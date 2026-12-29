import { useEffect, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, useMap, useMapEvents } from "react-leaflet";
import { Link } from "react-router-dom";
import { CircleCheck, LocateFixed, MapPin, Navigation } from "lucide-react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import AddressSearch from "./AddressSearch";
import { DEFAULT_CENTER, getMyPosition } from "../utils/geo";
import { formatRSD } from "../utils/price";
import { sportEmoji } from "../utils/sports";
import { imageUrl, sportIcons } from "../utils/venues";
import { useTranslation } from "react-i18next";

// Sopstvena ikonica (izgled je u index.css, .map-pin), jer se podrazumevane
// Leaflet slike ne učitavaju kroz webpack. Bez emoji-ja u pinu je bela tačka.
const pinIcon = (emoji = "", extra = 0) =>
  L.divIcon({
    className: "map-pin",
    html: `<svg viewBox="0 0 40 50" aria-hidden="true"><path d="M20 49C20 49 38 31 38 19A18 18 0 1 0 2 19C2 31 20 49 20 49Z"/><circle cx="20" cy="19" r="${emoji ? 13 : 6}"/></svg><span>${emoji}</span>${
      extra > 0 ? `<b>+${extra}</b>` : ""
    }`,
    iconSize: [40, 50],
    iconAnchor: [20, 49],
    popupAnchor: [0, -46],
  });

const plainPin = pinIcon();

// Teren u katalogu: prvi sport u pinu, a broj ostalih u uglu
const venueIcon = (sports) => pinIcon(sportEmoji(sports[0]), sports.length - 1);

const meIcon = L.divIcon({
  className: "",
  html: '<div style="transform:translate(-50%,-50%);width:16px;height:16px;border-radius:9999px;background:#2563eb;border:3px solid #fff;box-shadow:0 0 0 2px #2563eb"></div>',
  iconSize: [0, 0],
});

const Tiles = () => (
  <TileLayer
    attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
  />
);

// Pomera mapu kad se promeni centar (MapContainer ga čita samo pri prvom prikazu)
function Recenter({ center }) {
  const map = useMap();

  useEffect(() => {
    if (center) {
      map.setView(center, Math.max(map.getZoom(), 15));
    }
  }, [center, map]);

  return null;
}

function ClickToPick({ onPick }) {
  useMapEvents({
    click: (e) => onPick([e.latlng.lat, e.latlng.lng]),
  });

  return null;
}

const mapButton =
  "inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-2 rounded-xl bg-white text-gray-800 shadow-md hover:bg-gray-50 disabled:opacity-60";

// Izbor lokacije u formi: klik na mapu postavlja pin, a pin može i da se prevuče.
// value: [lat, lng] ili null; required samo menja tekst uputstva;
// invalid crveno označava mapu; mapClass je visina mape;
// onAddress(adresa) se poziva kad korisnik izabere rezultat pretrage
export function LocationPicker({
  value,
  onChange,
  required = false,
  invalid = false,
  mapClass = "h-72",
  onAddress,
}) {
  const { t } = useTranslation();

  const [center, setCenter] = useState(null);
  const [locating, setLocating] = useState(false);

  const useMyLocation = async () => {
    setLocating(true);

    try {
      const position = await getMyPosition();
      onChange(position);
      setCenter(position);
    } catch (error) {
      alert(error.message);
    } finally {
      setLocating(false);
    }
  };

  return (
    <div
      className={`rounded-2xl overflow-hidden border ${
        invalid ? "border-red-500 ring-2 ring-red-500/30" : "border-gray-200"
      }`}
    >
      <AddressSearch
        onSelect={(place) => {
          onChange(place.position);
          setCenter(place.position);
          onAddress?.(place.address);
        }}
      />

      <div className="relative">
        <MapContainer
          center={value || DEFAULT_CENTER}
          zoom={value ? 15 : 13}
          className={`${mapClass} w-full z-0`}
        >
          <Tiles />
          <ClickToPick onPick={onChange} />
          <Recenter center={center} />
          {value && (
            <Marker
              position={value}
              icon={plainPin}
              draggable
              eventHandlers={{
                dragend: (e) => {
                  const { lat, lng } = e.target.getLatLng();
                  onChange([lat, lng]);
                },
              }}
            />
          )}
        </MapContainer>

        <button
          type="button"
          onClick={useMyLocation}
          disabled={locating}
          className={`${mapButton} absolute top-3 right-3 z-10`}
        >
          <LocateFixed size={16} className="text-blue-600" />
          {locating ? t("locationMap.searching") : t("locationMap.myLocation")}
        </button>
      </div>

      <div
        className={`flex items-center gap-2.5 px-4 py-2.5 text-sm ${
          value ? "bg-green-50 text-green-800" : invalid ? "bg-red-50 text-red-700" : "bg-gray-50 text-gray-600"
        }`}
      >
        {value ? <CircleCheck size={18} className="shrink-0" /> : <MapPin size={18} className="shrink-0" />}

        <p className="flex-1">
          {value
            ? t("locationMap.locationIsMarkedClickThe")
            : required
            ? t("locationMap.clickTheMapToMark")
            : t("locationMap.clickTheMapToMark2")}
        </p>

        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="font-semibold text-red-600 hover:underline shrink-0"
          >
            {t("common.remove")}
          </button>
        )}
      </div>
    </div>
  );
}

// Prikaz lokacije termina sa linkom za navigaciju
export function LocationView({ latitude, longitude }) {
  const { t } = useTranslation();

  const position = [latitude, longitude];

  return (
    <div>
      <MapContainer
        center={position}
        zoom={15}
        scrollWheelZoom={false}
        className="h-64 w-full rounded-2xl border border-gray-200 z-0"
      >
        <Tiles />
        <Marker position={position} icon={plainPin} />
      </MapContainer>

      <a
        href={`https://www.google.com/maps/dir/?api=1&destination=${latitude},${longitude}`}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-2 mt-3 px-4 py-2 rounded-xl bg-green-50 hover:bg-green-100 text-green-700 font-semibold"
      >
        <Navigation size={16} />
        {t("locationMap.directionsToTheVenue")}
      </a>
    </div>
  );
}

// Prilagođava prikaz tako da se vide svi tereni (i moja lokacija)
function FitBounds({ points }) {
  const map = useMap();
  const key = JSON.stringify(points);

  useEffect(() => {
    const list = JSON.parse(key);

    if (list.length === 1) {
      map.setView(list[0], 14);
    } else if (list.length > 1) {
      map.fitBounds(list, { padding: [50, 50], maxZoom: 15 });
    }
  }, [key, map]);

  return null;
}

// Mapa svih terena iz kataloga; klik na teren otvara kratak opis sa linkom
export function VenuesMap({ venues, myPosition = null }) {
  const { t } = useTranslation();

  const points = venues.map((v) => [v.latitude, v.longitude]);

  if (myPosition) points.push(myPosition);

  return (
    <MapContainer
      center={points[0] || DEFAULT_CENTER}
      zoom={13}
      scrollWheelZoom={false}
      className="h-72 sm:h-96 lg:h-[28rem] w-full rounded-2xl border border-gray-200 shadow-sm z-0"
    >
      <Tiles />
      <FitBounds points={points} />

      {myPosition && <Marker position={myPosition} icon={meIcon} />}

      {venues.map((venue) => (
        <Marker
          key={venue.id}
          position={[venue.latitude, venue.longitude]}
          icon={venueIcon(venue.sports)}
          title={venue.name}
          alt={venue.name}
        >
          <Popup className="venue-popup" minWidth={230} maxWidth={230}>
            {venue.cover_image && (
              <img src={imageUrl(venue.cover_image)} alt="" className="w-full h-28 object-cover" />
            )}

            <div className="p-3.5">
              <div className="font-bold text-base leading-tight">{venue.name}</div>
              <div className="text-gray-600 mt-0.5">{venue.address}</div>

              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-gray-700">
                <span className="text-base">{sportIcons(venue.sports)}</span>
                {venue.price_per_hour !== null && venue.price_per_hour !== undefined && (
                  <span className="font-semibold">
                    {formatRSD(venue.price_per_hour)} {t("common.perHour")}
                  </span>
                )}
              </div>

              <Link
                to={`/tereni/${venue.id}`}
                className="block mt-3 text-center py-2 rounded-lg font-semibold bg-green-600 hover:bg-green-700 !text-white"
              >
                {t("locationMap.venueDetails")}
              </Link>
            </div>
          </Popup>
        </Marker>
      ))}
    </MapContainer>
  );
}
