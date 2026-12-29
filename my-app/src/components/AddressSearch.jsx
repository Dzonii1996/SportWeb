import { useState } from "react";
import { MapPin, Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { searchAddress } from "../utils/geo";

// Pretraga adrese iznad mape. Stoji unutar drugih formi, pa nema svoj <form>:
// Enter pokreće pretragu umesto da pošalje celu formu.
function AddressSearch({ onSelect }) {
  const { t } = useTranslation();

  const [query, setQuery] = useState("");
  // null dok nema pretrage; [] kad ništa nije pronađeno
  const [places, setPlaces] = useState(null);
  const [searching, setSearching] = useState(false);
  const [failed, setFailed] = useState(false);

  const search = async () => {
    const text = query.trim();

    if (text.length < 3 || searching) return;

    setSearching(true);
    setFailed(false);

    try {
      setPlaces(await searchAddress(text));
    } catch {
      setPlaces(null);
      setFailed(true);
    } finally {
      setSearching(false);
    }
  };

  const select = (place) => {
    setPlaces(null);
    setQuery(place.address);
    onSelect(place);
  };

  return (
    <div className="bg-white border-b border-gray-200">
      <div className="flex items-center gap-2 p-2.5">
        <div className="relative flex-1 min-w-0">
          <Search size={18} className="absolute left-3 inset-y-0 my-auto text-gray-400 pointer-events-none" />
          <input
            type="text"
            inputMode="search"
            autoComplete="off"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPlaces(null);
              setFailed(false);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                search();
              }
              if (e.key === "Escape") setPlaces(null);
            }}
            placeholder={t("locationMap.searchPlaceholder")}
            aria-label={t("locationMap.searchPlaceholder")}
            maxLength={150}
            className="w-full pl-10 pr-3 py-2.5 rounded-xl border border-gray-300 outline-none focus:border-green-600 focus:ring-2 focus:ring-green-600/20"
          />
        </div>

        <button
          type="button"
          onClick={search}
          disabled={searching || query.trim().length < 3}
          className="px-4 py-2.5 rounded-xl font-semibold bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white shrink-0"
        >
          {searching ? t("locationMap.searching") : t("locationMap.search")}
        </button>
      </div>

      <div role="status">
        {(failed || places?.length === 0) && (
          <p className="px-4 pb-3 text-sm text-gray-600">
            {failed ? t("locationMap.searchFailed") : t("locationMap.nothingFound")}
          </p>
        )}
      </div>

      {places?.length > 0 && (
        <ul className="border-t border-gray-100 max-h-64 overflow-y-auto">
          {places.map((place) => (
            <li key={place.id}>
              <button
                type="button"
                onClick={() => select(place)}
                className="w-full flex items-start gap-2.5 px-4 py-2.5 text-left hover:bg-green-50"
              >
                <MapPin size={18} className="text-green-600 shrink-0 mt-0.5" />
                <span className="min-w-0">
                  <span className="block font-semibold">{place.address}</span>
                  <span className="block text-sm text-gray-500 truncate">{place.details}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export default AddressSearch;
