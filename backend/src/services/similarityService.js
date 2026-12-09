const { CAMPUS_LOCATIONS } = require('../utils/constants');

const STOP_WORDS = new Set([
  'a', 'an', 'the', 'and', 'or', 'but', 'in', 'on', 'at', 'to', 'for', 'of', 'with',
  'by', 'from', 'is', 'was', 'are', 'were', 'be', 'been', 'it', 'its', 'this', 'that',
  'my', 'i', 'me', 'lost', 'found', 'item', 'near', 'around', 'inside', 'outside',
  'very', 'has', 'have', 'had', 'some', 'please', 'help', 'college', 'campus',
]);

const SYNONYMS = new Map([
  ['laptop', ['notebook', 'computer', 'ultrabook', 'macbook', 'pc']],
  ['notebook', ['laptop', 'journal', 'diary', 'pad']],
  ['bottle', ['flask', 'thermos', 'hydroflask', 'sipper', 'tumbler']],
  ['flask', ['bottle', 'thermos', 'hydroflask']],
  ['headphones', ['earphones', 'earbuds', 'airpods', 'headset']],
  ['earbuds', ['earphones', 'headphones', 'airpods']],
  ['id', ['card', 'badge', 'pass', 'identity']],
  ['wallet', ['purse', 'cardholder', 'billfold']],
  ['bag', ['backpack', 'rucksack', 'tote', 'satchel', 'pouch']],
  ['backpack', ['bag', 'rucksack']],
  ['charger', ['adapter', 'cable', 'powerbank']],
  ['glasses', ['spectacles', 'eyeglasses', 'frames', 'sunglasses']],
  ['keys', ['keychain', 'key', 'fob']],
  ['phone', ['smartphone', 'mobile', 'iphone', 'android']],
  ['navy', ['blue', 'darkblue']],
  ['charcoal', ['gray', 'grey', 'black']],
  ['grey', ['gray', 'silver']],
  ['gray', ['grey', 'silver']],
]);

function normalizeText(text) {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function tokenize(text, expandSynonyms = false) {
  const norm = normalizeText(text);
  if (!norm) return [];
  const tokens = norm.split(' ').filter((t) => t.length > 1 && !STOP_WORDS.has(t));
  if (!expandSynonyms) return Array.from(new Set(tokens));

  const expanded = new Set(tokens);
  for (const token of tokens) {
    const syns = SYNONYMS.get(token);
    if (syns) {
      syns.forEach((s) => expanded.add(s));
    }
  }
  return Array.from(expanded);
}

function tokenJaccardSimilarity(textA, textB) {
  const rawA = new Set(tokenize(textA, false));
  const rawB = new Set(tokenize(textB, false));
  if (rawA.size === 0 || rawB.size === 0) return 0;

  const expA = new Set(tokenize(textA, true));
  const expB = new Set(tokenize(textB, true));

  let exactOverlap = 0;
  for (const t of rawA) {
    if (rawB.has(t)) exactOverlap += 1;
  }

  let expandedOverlap = 0;
  for (const t of expA) {
    if (expB.has(t)) expandedOverlap += 1;
  }

  const exactUnion = new Set([...rawA, ...rawB]).size;
  const expandedUnion = new Set([...expA, ...expB]).size;

  const exactScore = exactUnion > 0 ? exactOverlap / exactUnion : 0;
  const semanticScore = expandedUnion > 0 ? expandedOverlap / expandedUnion : 0;

  // Cosine-style normalization favors partial matches with rich descriptions
  const cosineLike =
    rawA.size > 0 && rawB.size > 0
      ? expandedOverlap / Math.sqrt(expA.size * expB.size)
      : 0;

  const blended = exactScore * 0.45 + semanticScore * 0.25 + Math.min(1, cosineLike) * 0.30;
  return Math.round(Math.min(1, blended * 1.25) * 100);
}

function stringSimilarity(a, b) {
  const normA = normalizeText(a);
  const normB = normalizeText(b);
  if (!normA || !normB) return null;
  if (normA === normB) return 100;
  if (normA.includes(normB) || normB.includes(normA)) return 88;
  return tokenJaccardSimilarity(normA, normB);
}

function resolveLocation(locationStr, lat, lng) {
  const norm = normalizeText(locationStr);
  let matched = null;

  for (const loc of CAMPUS_LOCATIONS) {
    const target = normalizeText(loc.name);
    if (norm === target || norm.includes(target) || target.includes(norm)) {
      matched = loc;
      break;
    }
    if (loc.aliases.some((alias) => norm.includes(normalizeText(alias)))) {
      matched = loc;
      break;
    }
  }

  const resolvedLat = Number.isFinite(Number(lat)) && lat !== null ? Number(lat) : matched?.lat || null;
  const resolvedLng = Number.isFinite(Number(lng)) && lng !== null ? Number(lng) : matched?.lng || null;

  return {
    raw: locationStr || '',
    normalized: norm,
    canonicalName: matched?.name || locationStr || '',
    zone: matched?.zone || null,
    lat: resolvedLat,
    lng: resolvedLng,
  };
}

function haversineMeters(lat1, lng1, lat2, lng2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calculateLocationSimilarity(lostItem, foundItem) {
  const locA = resolveLocation(lostItem.lost_location, lostItem.lost_latitude, lostItem.lost_longitude);
  const locB = resolveLocation(foundItem.found_location, foundItem.found_latitude, foundItem.found_longitude);

  if (!locA.normalized || !locB.normalized) {
    return { score: 0, available: false, reason: null };
  }

  if (locA.canonicalName && locB.canonicalName && locA.canonicalName === locB.canonicalName) {
    return { score: 98, available: true, reason: `Same campus location (${locA.canonicalName})` };
  }

  if (locA.lat !== null && locB.lat !== null && locA.lng !== null && locB.lng !== null) {
    const meters = Math.round(haversineMeters(locA.lat, locA.lng, locB.lat, locB.lng));
    // Campus-scale decay: 0m -> 100, 150m -> ~85, 350m -> ~65, 700m -> ~35, >1200m -> 10
    const geoScore = Math.max(10, Math.round(100 * Math.exp(-meters / 450)));
    const zoneBonus = locA.zone && locB.zone && locA.zone === locB.zone ? 8 : 0;
    const finalScore = Math.min(100, geoScore + zoneBonus);
    const reason =
      meters <= 250
        ? `Nearby campus locations (~${meters}m apart)`
        : locA.zone && locA.zone === locB.zone
        ? `Same campus zone (${locA.zone}, ~${meters}m apart)`
        : `Locations ~${meters}m apart`;
    return { score: finalScore, available: true, reason };
  }

  const textLocScore = tokenJaccardSimilarity(locA.raw, locB.raw);
  return {
    score: textLocScore,
    available: true,
    reason: textLocScore >= 60 ? 'Similar location description' : null,
  };
}

function parseTimestamp(dateStr, timeStr) {
  if (!dateStr) return null;
  const cleanDate = String(dateStr).trim();
  const cleanTime = timeStr && /^\d{1,2}:\d{2}/.test(String(timeStr).trim()) ? String(timeStr).trim() : '12:00';
  const parsed = new Date(`${cleanDate}T${cleanTime}:00`);
  if (Number.isNaN(parsed.getTime())) {
    const dateOnly = new Date(cleanDate);
    return Number.isNaN(dateOnly.getTime()) ? null : dateOnly;
  }
  return parsed;
}

function calculateTimeSimilarity(lostItem, foundItem) {
  const lostDt = parseTimestamp(lostItem.lost_date, lostItem.lost_time);
  const foundDt = parseTimestamp(foundItem.found_date, foundItem.found_time);

  if (!lostDt || !foundDt) {
    return { score: 0, available: false, reason: null };
  }

  const diffHours = (foundDt.getTime() - lostDt.getTime()) / (1000 * 60 * 60);

  // If found significantly BEFORE lost (> 24 hours earlier), incompatible timeline
  if (diffHours < -24) {
    const daysBefore = Math.abs(diffHours / 24);
    const penaltyScore = Math.max(5, Math.round(35 - daysBefore * 8));
    return { score: penaltyScore, available: true, reason: null };
  }

  // Within 24h before (reporting time approximation) to 14 days after
  const effectiveHours = Math.max(0, diffHours);
  if (effectiveHours <= 6) {
    return { score: 98, available: true, reason: 'Found within hours of being lost' };
  }
  if (effectiveHours <= 24) {
    return { score: 90, available: true, reason: 'Compatible same-day / 24h timeline' };
  }
  if (effectiveHours <= 72) {
    return { score: 78, available: true, reason: 'Found within 3 days of loss' };
  }
  if (effectiveHours <= 168) {
    return { score: 62, available: true, reason: 'Found within 1 week of loss' };
  }
  const daysAfter = effectiveHours / 24;
  const score = Math.max(15, Math.round(70 * Math.exp(-daysAfter / 20)));
  return { score, available: true, reason: score >= 50 ? 'Compatible recovery window' : null };
}

function safeJsonParse(value, fallback = null) {
  if (!value) return fallback;
  if (typeof value === 'object') return value;
  try {
    return JSON.parse(value);
  } catch {
    return fallback;
  }
}

function calculateImageSimilarity(lostItem, foundItem) {
  const lostImg = safeJsonParse(lostItem.image_analysis);
  const foundImg = safeJsonParse(foundItem.image_analysis);

  const hasLostImg = Boolean(lostItem.image_path && lostImg);
  const hasFoundImg = Boolean(foundItem.image_path && foundImg);

  if (!hasLostImg && !hasFoundImg) {
    return { score: 0, mode: 'none', available: false, reason: null };
  }

  // Cross-modal comparison when only one side uploaded a photo
  if (hasLostImg !== hasFoundImg) {
    const imgData = hasLostImg ? lostImg : foundImg;
    const textItem = hasLostImg ? foundItem : lostItem;

    const imgText = [
      ...(imgData.detected_objects || []),
      ...(imgData.dominant_colors || []),
      imgData.recognizable_brand || '',
      ...(imgData.visual_tags || []),
      imgData.concise_description || '',
    ].join(' ');

    const itemText = [
      textItem.item_name,
      textItem.brand,
      textItem.color,
      textItem.description,
      textItem.visible_details || textItem.identifying_features || '',
    ].join(' ');

    const crossScore = tokenJaccardSimilarity(imgText, itemText);
    // Cap cross-modal comparison at 82 since only one image exists
    const capped = Math.min(82, Math.round(crossScore * 0.95));
    return {
      score: capped,
      mode: 'cross_modal',
      available: true,
      reason: capped >= 55 ? 'Uploaded photo aligns with item description' : null,
    };
  }

  // Both sides have uploaded images & analysis
  const lostVisualText = [
    ...(lostImg.detected_objects || []),
    ...(lostImg.visual_tags || []),
    lostImg.concise_description || '',
  ].join(' ');

  const foundVisualText = [
    ...(foundImg.detected_objects || []),
    ...(foundImg.visual_tags || []),
    foundImg.concise_description || '',
  ].join(' ');

  const visualDescScore = tokenJaccardSimilarity(lostVisualText, foundVisualText);

  const lostColors = (lostImg.dominant_colors || []).join(' ');
  const foundColors = (foundImg.dominant_colors || []).join(' ');
  const colorScore = lostColors && foundColors ? tokenJaccardSimilarity(lostColors, foundColors) : 50;

  let brandBonus = 0;
  if (lostImg.recognizable_brand && foundImg.recognizable_brand) {
    const bSim = stringSimilarity(lostImg.recognizable_brand, foundImg.recognizable_brand);
    brandBonus = bSim >= 80 ? 15 : -10;
  }

  const combined = Math.max(0, Math.min(100, Math.round(visualDescScore * 0.7 + colorScore * 0.3 + brandBonus)));
  return {
    score: combined,
    mode: 'both_images',
    available: true,
    reason: combined >= 65 ? 'Similar object appearance & visual characteristics' : null,
  };
}

function calculateAttributeSimilarity(lostItem, foundItem) {
  let totalWeight = 0;
  let weightedSum = 0;
  const reasons = [];

  // Category (required on both)
  if (lostItem.category && foundItem.category) {
    const sameCat = normalizeText(lostItem.category) === normalizeText(foundItem.category);
    totalWeight += 0.35;
    weightedSum += (sameCat ? 100 : 15) * 0.35;
    if (sameCat) reasons.push(`Matching category (${lostItem.category})`);
  }

  // Item name
  const nameSim = stringSimilarity(lostItem.item_name, foundItem.item_name);
  if (nameSim !== null) {
    totalWeight += 0.25;
    weightedSum += nameSim * 0.25;
  }

  // Brand (only score if at least one or both present; never treat missing as confirmed match!)
  if (lostItem.brand && foundItem.brand) {
    const brandSim = stringSimilarity(lostItem.brand, foundItem.brand);
    totalWeight += 0.20;
    weightedSum += brandSim * 0.20;
    if (brandSim >= 80) {
      reasons.push(`Same brand (${lostItem.brand})`);
    }
  } else if (lostItem.brand || foundItem.brand) {
    // One side missing brand: slight neutral-low contribution without treating as match
    totalWeight += 0.10;
    weightedSum += 35 * 0.10;
  }

  // Color
  if (lostItem.color && foundItem.color) {
    const colorSim = stringSimilarity(lostItem.color, foundItem.color);
    totalWeight += 0.20;
    weightedSum += colorSim * 0.20;
    if (colorSim >= 70) {
      reasons.push(`Similar color (${lostItem.color})`);
    }
  } else if (lostItem.color || foundItem.color) {
    totalWeight += 0.10;
    weightedSum += 35 * 0.10;
  }

  const score = totalWeight > 0 ? Math.round(weightedSum / totalWeight) : 0;
  return { score, reasons };
}

function calculateDescriptionSimilarity(lostItem, foundItem) {
  const lostText = [
    lostItem.item_name,
    lostItem.description,
    lostItem.identifying_features || '',
    lostItem.brand || '',
    lostItem.color || '',
  ].join(' ');

  const foundText = [
    foundItem.item_name,
    foundItem.description,
    foundItem.visible_details || '',
    foundItem.brand || '',
    foundItem.color || '',
  ].join(' ');

  return tokenJaccardSimilarity(lostText, foundText);
}

module.exports = {
  normalizeText,
  tokenize,
  tokenJaccardSimilarity,
  stringSimilarity,
  resolveLocation,
  calculateLocationSimilarity,
  calculateTimeSimilarity,
  calculateImageSimilarity,
  calculateAttributeSimilarity,
  calculateDescriptionSimilarity,
  safeJsonParse,
};
