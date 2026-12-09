import { useEffect, useState, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import {
  Search,
  MapPin,
  Calendar,
  Filter,
  ChevronLeft,
  ChevronRight,
  Eye,
  X,
  Lock,
  Package,
} from 'lucide-react';
import api, { getApiErrorMessage } from '../services/api';
import { ITEM_CATEGORIES, CAMPUS_LOCATIONS, resolveImageUrl, formatDate } from '../utils/constants';
import StatusBadge from '../components/StatusBadge';
import { useToast } from '../components/ToastProvider';

export default function BrowseItemsPage() {
  const { showToast } = useToast();
  const [searchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState('lost');
  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState('All');
  const [location, setLocation] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [sort, setSort] = useState('newest');
  const [page, setPage] = useState(1);

  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, totalPages: 1 });
  const [loading, setLoading] = useState(true);
  const [selectedItem, setSelectedItem] = useState(null);

  const fetchItems = useCallback(async () => {
    setLoading(true);
    try {
      const endpoint = activeTab === 'lost' ? '/lost-items' : '/found-items';
      const res = await api.get(endpoint, {
        params: {
          search,
          category,
          location,
          dateFrom,
          sort,
          page,
          limit: 9,
        },
      });
      setItems(res.data.data.items || []);
      setPagination(res.data.data.pagination || { total: 0, page: 1, totalPages: 1 });
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Failed to fetch items.'), 'error');
    } finally {
      setLoading(false);
    }
  }, [activeTab, search, category, location, dateFrom, sort, page, showToast]);

  useEffect(() => {
    fetchItems();
  }, [fetchItems]);

  const openDetails = async (item) => {
    try {
      const endpoint = activeTab === 'lost' ? `/lost-items/${item.id}` : `/found-items/${item.id}`;
      const res = await api.get(endpoint);
      setSelectedItem({ ...res.data.data.item, matchCount: res.data.data.matchCount, kind: activeTab });
    } catch (err) {
      showToast(getApiErrorMessage(err), 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Tabs & Search */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="inline-flex rounded-xl bg-slate-100 p-1 self-start">
            <button
              onClick={() => {
                setActiveTab('lost');
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'lost' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Lost Items
            </button>
            <button
              onClick={() => {
                setActiveTab('found');
                setPage(1);
              }}
              className={`px-4 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'found' ? 'bg-white text-slate-900 shadow-2xs' : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Found Items
            </button>
          </div>

          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              placeholder={`Search ${activeTab} items by name, brand, color...`}
              className="w-full pl-10 pr-4 py-2 text-sm border border-slate-200 rounded-xl bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500"
            />
          </div>
        </div>

        {/* Filters */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-100">
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-slate-400 shrink-0" />
            <select
              value={category}
              onChange={(e) => {
                setCategory(e.target.value);
                setPage(1);
              }}
              className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
            >
              <option value="All">All Categories</option>
              {ITEM_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>

          <select
            value={location}
            onChange={(e) => {
              setLocation(e.target.value);
              setPage(1);
            }}
            className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
          >
            <option value="">All Campus Locations</option>
            {CAMPUS_LOCATIONS.map((l) => (
              <option key={l} value={l}>
                {l}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => {
              setDateFrom(e.target.value);
              setPage(1);
            }}
            aria-label="Filter from date"
            className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
          />

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="w-full px-3 py-2 text-xs font-medium border border-slate-200 rounded-xl bg-white"
          >
            <option value="newest">Newest Reported</option>
            <option value="oldest">Oldest First</option>
            <option value="date_desc">Latest Event Date</option>
            <option value="name_asc">Name (A-Z)</option>
          </select>
        </div>
      </div>

      {/* Items Grid */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {Array.from({ length: 6 }).map((_, i) => (
            <div key={i} className="h-72 rounded-2xl bg-white border border-slate-200 animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
          <Package className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <h3 className="font-bold text-slate-900">No {activeTab} items match your filters</h3>
          <p className="text-sm text-slate-500 mt-1">Try adjusting your search keywords or category filter.</p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {items.map((item) => {
            const loc = activeTab === 'lost' ? item.lost_location : item.found_location;
            const dateVal = activeTab === 'lost' ? item.lost_date : item.found_date;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200 overflow-hidden shadow-2xs hover:shadow-md hover:border-indigo-200 transition flex flex-col"
              >
                <div className="h-44 bg-slate-100 relative overflow-hidden flex items-center justify-center">
                  {item.image_path ? (
                    <img
                      src={resolveImageUrl(item.image_path)}
                      alt={item.item_name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-12 h-12 text-slate-300" />
                  )}
                  <div className="absolute top-3 right-3">
                    <StatusBadge value={item.status} />
                  </div>
                </div>

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <span className="text-[11px] font-semibold text-indigo-600 bg-indigo-50 px-2 py-0.5 rounded-md">
                      {item.category}
                    </span>
                    <h3 className="mt-2 font-bold text-slate-900 line-clamp-1">{item.item_name}</h3>
                    <p className="mt-1 text-xs text-slate-500 line-clamp-2">{item.description}</p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-100">
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span className="inline-flex items-center gap-1 truncate">
                        <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                        {loc}
                      </span>
                      <span className="inline-flex items-center gap-1 shrink-0">
                        <Calendar className="w-3.5 h-3.5 text-slate-400" />
                        {formatDate(dateVal)}
                      </span>
                    </div>

                    <button
                      onClick={() => openDetails(item)}
                      className="w-full inline-flex items-center justify-center gap-1.5 py-2 rounded-xl bg-slate-50 hover:bg-indigo-50 text-slate-700 hover:text-indigo-700 text-xs font-semibold border border-slate-200 hover:border-indigo-200 transition"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      View Details
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination */}
      {pagination.totalPages > 1 && (
        <div className="flex items-center justify-between bg-white rounded-2xl border border-slate-200 px-4 py-3">
          <p className="text-xs text-slate-500">
            Page <strong>{pagination.page}</strong> of <strong>{pagination.totalPages}</strong> ({pagination.total} items)
          </p>
          <div className="flex items-center gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-2 rounded-xl border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              disabled={page >= pagination.totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-2 rounded-xl border border-slate-200 disabled:opacity-40 hover:bg-slate-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Item Details Modal */}
      {selectedItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-xs p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl max-w-lg w-full overflow-hidden max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100">
              <h3 className="font-bold text-slate-900">{selectedItem.item_name}</h3>
              <button onClick={() => setSelectedItem(null)} className="p-1 text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4">
              {selectedItem.image_path && (
                <img
                  src={resolveImageUrl(selectedItem.image_path)}
                  alt={selectedItem.item_name}
                  className="w-full h-52 object-cover rounded-xl border border-slate-200 bg-slate-50"
                />
              )}
              <div className="flex flex-wrap items-center gap-2">
                <StatusBadge value={selectedItem.status} />
                <span className="text-xs font-semibold text-indigo-600 bg-indigo-50 px-2.5 py-0.5 rounded-full">
                  {selectedItem.category}
                </span>
                {selectedItem.brand && (
                  <span className="text-xs text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    Brand: {selectedItem.brand}
                  </span>
                )}
                {selectedItem.color && (
                  <span className="text-xs text-slate-600 bg-slate-100 px-2.5 py-0.5 rounded-full">
                    Color: {selectedItem.color}
                  </span>
                )}
              </div>
              <p className="text-sm text-slate-700 leading-relaxed">{selectedItem.description}</p>
              <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 rounded-xl p-3 border border-slate-200/70">
                <div>
                  <span className="text-slate-400 block">Location</span>
                  <span className="font-semibold text-slate-800">
                    {selectedItem.kind === 'lost' ? selectedItem.lost_location : selectedItem.found_location}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Date</span>
                  <span className="font-semibold text-slate-800">
                    {formatDate(selectedItem.kind === 'lost' ? selectedItem.lost_date : selectedItem.found_date)}
                  </span>
                </div>
              </div>

              {selectedItem.kind === 'found' && selectedItem.has_private_clues && (
                <div className="rounded-xl bg-indigo-50 border border-indigo-100 p-3 flex items-center gap-2.5 text-xs text-indigo-800">
                  <Lock className="w-4 h-4 text-indigo-600 shrink-0" />
                  <span>
                    Finder recorded confidential ownership clues. They are protected and verified via the AI Verification Agent.
                  </span>
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2">
                <Link
                  to="/matches"
                  onClick={() => setSelectedItem(null)}
                  className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-xs font-semibold hover:bg-indigo-700"
                >
                  Check AI Matches ({selectedItem.matchCount ?? 0})
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
