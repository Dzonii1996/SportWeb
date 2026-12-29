import { useEffect, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { Check, ImagePlus, X } from "lucide-react";
import { LocationPicker } from "../components/LocationMap";
import VenueCard from "../components/VenueCard";
import { API_URL } from "../config";
import { authHeader } from "../utils/auth";
import { SPORTS, sportOption } from "../utils/sports";
import {
  SURFACES,
  MAX_IMAGES,
  imageUrl,
  useAdminStatus,
} from "../utils/venues";
import { useTranslation } from "react-i18next";
import i18n, { surfaceLabel } from "../i18n";

const EMPTY = {
  name: "",
  address: "",
  sports: ["Fudbal"],
  surface: "",
  indoor: false,
  price_per_hour: "",
  working_hours: "",
  phone: "",
  description: "",
};

const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_MB = 5; // kao na serveru (middleware/upload.js)

const input =
  "w-full border border-gray-300 px-3.5 py-3 rounded-xl outline-none focus:border-green-600 focus:ring-2 focus:ring-green-600/20";

// Dugme za izbor (sport, unutra/napolju); pravo polje je skriveno, pa radi i tastatura
const choice = (active) =>
  `flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border-2 font-semibold cursor-pointer transition focus-within:ring-2 focus-within:ring-green-600/40 ${
    active
      ? "border-green-600 bg-green-50 text-green-800"
      : "border-gray-200 text-gray-700 hover:border-gray-300 hover:bg-gray-50"
  }`;

function Section({ title, children }) {
  return (
    <section className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-6 space-y-5">
      <h2 className="text-xl font-bold">{title}</h2>
      {children}
    </section>
  );
}

function Field({ label, optional = false, children }) {
  const { t } = useTranslation();

  return (
    <label className="block">
      <span className="block font-medium mb-1.5">
        {label}
        {optional && (
          <span className="text-sm font-normal text-gray-500"> ({t("venueForm.optional")})</span>
        )}
      </span>
      {children}
    </label>
  );
}

function Thumb({ src, cover, label, onRemove }) {
  const { t } = useTranslation();

  return (
    <div className="relative aspect-[4/3] rounded-xl overflow-hidden bg-gray-100">
      <img src={src} alt="" className="w-full h-full object-cover" />

      {cover && (
        <span className="absolute bottom-2 left-2 text-xs font-semibold px-2 py-0.5 rounded-full bg-black/60 text-white">
          {t("venueForm.cover")}
        </span>
      )}

      <button
        type="button"
        onClick={onRemove}
        aria-label={label}
        className="absolute top-1.5 right-1.5 w-8 h-8 rounded-full bg-black/60 hover:bg-red-600 text-white flex items-center justify-center"
      >
        <X size={16} />
      </button>
    </div>
  );
}

// Predlog novog terena (korisnik), dodavanje (admin) i izmena (admin ili vlasnik, /tereni/:id/izmeni)
function VenueForm() {
  const { t } = useTranslation();

  const { id } = useParams();
  const navigate = useNavigate();
  const editing = Boolean(id);
  const { isAdmin } = useAdminStatus();

  const [form, setForm] = useState(EMPTY);
  const [position, setPosition] = useState(null);
  const [images, setImages] = useState([]);
  // Izabrane slike koje još nisu poslate: { file, url } (url je za prikaz)
  const [newFiles, setNewFiles] = useState([]);
  const [dragging, setDragging] = useState(false);
  // Posle neuspelog slanja crveno označava šta fali
  const [showMissing, setShowMissing] = useState(false);
  const locationRef = useRef(null);
  const sportsRef = useRef(null);
  const [loaded, setLoaded] = useState(!editing);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!editing) return;

    fetch(`${API_URL}/api/venues/${id}`, { headers: authHeader() })
      .then((res) => res.json())
      .then((data) => {
        if (!data.success || !data.can_edit) {
          setError(i18n.t("venueForm.onlyTheAdminOrThe"));
        } else {
          const v = data.venue;

          setForm({
            name: v.name,
            address: v.address,
            sports: v.sports,
            surface: v.surface || "",
            indoor: v.indoor,
            price_per_hour: v.price_per_hour ?? "",
            working_hours: v.working_hours || "",
            phone: v.phone || "",
            description: v.description || "",
          });
          setPosition([v.latitude, v.longitude]);
          setImages(data.images);
        }

        setLoaded(true);
      });
  }, [editing, id]);

  const set = (field) => (e) => setForm({ ...form, [field]: e.target.value });

  const toggleSport = (sport) => {
    const sports = form.sports.includes(sport)
      ? form.sports.filter((s) => s !== sport)
      : [...form.sports, sport];

    setForm({ ...form, sports });
  };

  const freeSlots = MAX_IMAGES - images.length;

  const addFiles = (list) => {
    const isOk = (f) => IMAGE_TYPES.includes(f.type) && f.size <= MAX_IMAGE_MB * 1024 * 1024;
    const files = [...list];
    const rejected = files.filter((f) => !isOk(f));
    const accepted = files.filter(isOk);
    const room = Math.max(0, freeSlots - newFiles.length);

    if (rejected.length > 0) {
      alert(
        t("venueForm.wrongFile", {
          size: MAX_IMAGE_MB,
          names: rejected.map((f) => f.name).join(", "),
        })
      );
    }

    if (accepted.length > room) {
      alert(t("venueForm.aVenueCanHaveAt", { MAX_IMAGES }));
    }

    setNewFiles([
      ...newFiles,
      ...accepted.slice(0, room).map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  };

  const removeFile = (item) => {
    URL.revokeObjectURL(item.url);
    setNewFiles(newFiles.filter((f) => f !== item));
  };

  const deleteImage = async (image) => {
    if (!window.confirm(t("venueForm.deleteTheImage"))) return;

    const res = await fetch(`${API_URL}/api/venues/${id}/images/${image.id}`, {
      method: "DELETE",
      headers: authHeader(),
    });
    const data = await res.json();

    if (data.success) {
      setImages(images.filter((i) => i.id !== image.id));
    } else {
      alert(data.message);
    }
  };

  const uploadFiles = async (venueId) => {
    if (newFiles.length === 0) return true;

    const body = new FormData();
    newFiles.forEach(({ file }) => body.append("images", file));

    const res = await fetch(`${API_URL}/api/venues/${venueId}/images`, {
      method: "POST",
      headers: authHeader(),
      body,
    });
    const data = await res.json();

    if (!data.success) {
      alert(t("venueForm.theVenueWasSavedBut", { message: data.message }));
    }

    return data.success;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!position || form.sports.length === 0) {
      setShowMissing(true);
      (position ? sportsRef : locationRef).current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    setSaving(true);

    try {
      const res = await fetch(`${API_URL}/api/venues${editing ? `/${id}` : ""}`, {
        method: editing ? "PUT" : "POST",
        headers: { "Content-Type": "application/json", ...authHeader() },
        body: JSON.stringify({
          ...form,
          latitude: position[0],
          longitude: position[1],
        }),
      });
      const data = await res.json();

      if (!data.success) {
        alert(data.message);
        return;
      }

      await uploadFiles(data.venue.id);

      alert(data.message);
      navigate(`/tereni/${data.venue.id}`);

    } catch (err) {
      alert(t("venueForm.couldNotSaveTheVenue"));
    } finally {
      setSaving(false);
    }
  };

  if (!loaded) {
    return <div className="text-center mt-20 text-xl">{t("common.loading")}</div>;
  }

  if (error) {
    return <div className="max-w-xl mx-auto p-6 text-center mt-10 text-xl">{error}</div>;
  }

  const title = editing ? t("common.editVenue") : isAdmin ? t("common.addAVenue") : t("common.suggestAVenue");

  const steps = [
    [t("venueForm.location"), Boolean(position)],
    [t("venueForm.address"), form.address.trim().length >= 2],
    [t("venueForm.name"), form.name.trim().length >= 2],
    [t("venueForm.oneSport"), form.sports.length > 0],
  ];

  const preview = {
    ...form,
    id: id || 0,
    name: form.name || t("venueForm.yourVenue"),
    address: form.address || t("venueForm.address"),
    price_per_hour: form.price_per_hour === "" ? null : Number(form.price_per_hour),
    cover_image: images[0]?.path,
    rating_count: 0,
    upcoming_matches: 0,
  };

  return (
    <div className="min-h-screen bg-gray-100 py-4 sm:py-10 px-4">
      <form onSubmit={handleSubmit} className="max-w-6xl mx-auto">
        <h1 className="text-2xl sm:text-4xl font-bold">{title}</h1>

        {!editing && !isAdmin && (
          <p className="text-gray-600 mt-2 max-w-2xl">{t("venueForm.theAdminSeesYourSuggestion")}</p>
        )}

        <div className="grid lg:grid-cols-[minmax(0,1fr)_340px] gap-4 sm:gap-6 items-start mt-5 sm:mt-8">
          <div className="space-y-4 sm:space-y-6 min-w-0">
            <Section title={t("venueForm.whereIsIt")}>
              <div ref={locationRef}>
                <LocationPicker
                  value={position}
                  onChange={setPosition}
                  required
                  invalid={showMissing && !position}
                  mapClass="h-72 sm:h-96"
                  // Već upisanu adresu ne menjamo
                  onAddress={(address) =>
                    setForm((f) => (f.address.trim() ? f : { ...f, address: address.slice(0, 200) }))
                  }
                />
              </div>

              <Field label={t("venueForm.address")}>
                <input
                  className={input}
                  placeholder={t("venueForm.addressPlaceholder")}
                  value={form.address}
                  onChange={set("address")}
                  required
                  minLength={2}
                  maxLength={200}
                />
              </Field>
            </Section>

            <Section title={t("venueForm.aboutTheVenue")}>
              <Field label={t("venueForm.name")}>
                <input
                  className={input}
                  placeholder={t("venueForm.namePlaceholder")}
                  value={form.name}
                  onChange={set("name")}
                  required
                  minLength={2}
                  maxLength={100}
                />
              </Field>

              <fieldset ref={sportsRef}>
                <legend className="font-medium mb-1.5">{t("venueForm.sports")}</legend>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {SPORTS.map(({ value: sport }) => (
                    <label key={sport} className={choice(form.sports.includes(sport))}>
                      <input
                        type="checkbox"
                        checked={form.sports.includes(sport)}
                        onChange={() => toggleSport(sport)}
                        className="sr-only"
                      />
                      {sportOption(sport)}
                    </label>
                  ))}
                </div>
                {showMissing && form.sports.length === 0 && (
                  <p role="alert" className="mt-2 text-sm font-medium text-red-600">
                    {t("venueForm.pickAtLeastOneSport")}
                  </p>
                )}
              </fieldset>

              <fieldset>
                <legend className="font-medium mb-1.5">{t("venueForm.where")}</legend>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    [false, t("common.outdoors")],
                    [true, t("common.indoors")],
                  ].map(([value, label]) => (
                    <label key={label} className={choice(form.indoor === value)}>
                      <input
                        type="radio"
                        name="indoor"
                        checked={form.indoor === value}
                        onChange={() => setForm({ ...form, indoor: value })}
                        className="sr-only"
                      />
                      {label}
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="grid sm:grid-cols-2 gap-5">
                <Field label={t("venueForm.surface")} optional>
                  <select className={`${input} h-[50px]`} value={form.surface} onChange={set("surface")}>
                    <option value="">{t("venueForm.notSelected")}</option>
                    {SURFACES.map((s) => (
                      <option key={s} value={s}>{surfaceLabel(s)}</option>
                    ))}
                  </select>
                </Field>

                <Field label={t("venueForm.approximatePricePerHour")} optional>
                  <span className="relative block">
                    <input
                      type="number"
                      min="0"
                      max="1000000"
                      step="1"
                      value={form.price_per_hour}
                      onChange={set("price_per_hour")}
                      placeholder="2000"
                      className={`${input} pr-16`}
                    />
                    <span className="absolute inset-y-0 right-3.5 flex items-center text-gray-500 pointer-events-none">
                      {t("venueForm.rsdH")}
                    </span>
                  </span>
                </Field>
              </div>
            </Section>

            <Section title={t("venueForm.moreDetails")}>
              <div className="grid sm:grid-cols-2 gap-5">
                <Field label={t("venueForm.openingHours")} optional>
                  <input
                    className={input}
                    placeholder={t("venueForm.openingHoursPlaceholder")}
                    value={form.working_hours}
                    onChange={set("working_hours")}
                    maxLength={200}
                  />
                </Field>

                <Field label={t("venueForm.phone")} optional>
                  <input
                    className={input}
                    type="tel"
                    placeholder="06x xxx xxxx"
                    value={form.phone}
                    onChange={set("phone")}
                    maxLength={30}
                  />
                </Field>
              </div>

              <Field label={t("venueForm.description")} optional>
                <textarea
                  className={input}
                  rows={4}
                  placeholder={t("venueForm.descriptionPlaceholder")}
                  value={form.description}
                  onChange={set("description")}
                  maxLength={2000}
                />
              </Field>
            </Section>

            <Section title={t("venueForm.photos")}>
              {images.length + newFiles.length > 0 && (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  {images.map((img, i) => (
                    <Thumb
                      key={img.id}
                      src={imageUrl(img.path)}
                      cover={i === 0}
                      label={t("venueForm.deleteImage")}
                      onRemove={() => deleteImage(img)}
                    />
                  ))}

                  {newFiles.map((item, i) => (
                    <Thumb
                      key={item.url}
                      src={item.url}
                      cover={images.length === 0 && i === 0}
                      label={t("venueForm.removeImage")}
                      onRemove={() => removeFile(item)}
                    />
                  ))}
                </div>
              )}

              {newFiles.length < freeSlots && (
                <label
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragging(true);
                  }}
                  onDragLeave={() => setDragging(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setDragging(false);
                    addFiles(e.dataTransfer.files);
                  }}
                  className={`flex flex-col items-center text-center gap-1 px-4 py-8 rounded-2xl border-2 border-dashed cursor-pointer transition focus-within:ring-2 focus-within:ring-green-600/40 ${
                    dragging ? "border-green-600 bg-green-50" : "border-gray-300 hover:border-green-600 hover:bg-gray-50"
                  }`}
                >
                  <ImagePlus size={32} className="text-green-600 mb-1" />
                  <span className="font-semibold">{t("venueForm.dropPhotos")}</span>
                  <span className="text-sm text-gray-500">
                    {t("venueForm.photoRules", { MAX_IMAGES, size: MAX_IMAGE_MB })}
                  </span>
                  <input
                    type="file"
                    accept={IMAGE_TYPES.join(",")}
                    multiple
                    onChange={(e) => {
                      addFiles(e.target.files);
                      e.target.value = "";
                    }}
                    className="sr-only"
                  />
                </label>
              )}

              <p className="text-sm text-gray-500">{t("venueForm.onlyYourOwnPhotosNo")}</p>
            </Section>
          </div>

          {/* Pregled (na velikom ekranu), šta još fali i slanje */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <div className="hidden lg:block">
              <p className="text-sm font-medium text-gray-600 mb-2">{t("venueForm.preview")}</p>
              <div inert>
                <VenueCard venue={preview} coverSrc={images.length === 0 ? newFiles[0]?.url : null} />
              </div>
            </div>

            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-4 sm:p-5">
              <p className="font-bold mb-3">{t("venueForm.required")}</p>
              <ul className="space-y-2 mb-5">
                {steps.map(([label, done]) => (
                  <li key={label} className={`flex items-center gap-2.5 ${done ? "text-gray-900" : "text-gray-500"}`}>
                    <span
                      className={`w-5 h-5 rounded-full flex items-center justify-center shrink-0 ${
                        done ? "bg-green-600 text-white" : "border-2 border-gray-300"
                      }`}
                    >
                      {done && <Check size={13} strokeWidth={3} />}
                    </span>
                    {label}
                  </li>
                ))}
              </ul>

              <button
                type="submit"
                disabled={saving}
                className="w-full bg-green-600 hover:bg-green-700 disabled:opacity-60 text-white py-3 rounded-xl font-semibold"
              >
                {saving ? t("common.saving") : editing ? t("common.saveChanges") : isAdmin ? t("common.addAVenue") : t("venueForm.sendSuggestion")}
              </button>
            </div>
          </aside>
        </div>
      </form>
    </div>
  );
}

export default VenueForm;
