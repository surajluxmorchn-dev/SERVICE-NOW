import { useEffect, useRef, useState } from "react";
import {
  ChevronDown,
  Save,
  UserRound,
  Sparkles,
  MapPin,
  BriefcaseBusiness,
  CalendarDays,
  Mail,
  Camera,
  Trash2
} from "lucide-react";
import { readProfile, saveProfile as persistProfile } from "../../../hooks/useProfile";
import { apiClient, getApiErrorMessage } from "../../../api/client";
import "./Profile.css";

const locations = ["Bengaluru", "Chennai", "Hyderabad", "London", "New York", "Remote"];
const roles = ["Employee", "Management", "Admin"];
const jobTitles = [
  "Systems Administrator",
  "Network Administrator",
  "IT Manager",
  "Developer",
  "QA",
  "Manual Testing",
  "Automation Testing",
  "Data Analyst",
  "UI/UX Designer",
  "Business Analyst",
  "HR Manager"
];
const retiredJobTitles = new Set([
  "Service Desk Analyst",
  "IT Support Specialist",
  "Help Desk Technician",
  "Support Engineer"
]);
const officeLocations = [
  { name: "Bengaluru", latitude: 12.9716, longitude: 77.5946 },
  { name: "Chennai", latitude: 13.0827, longitude: 80.2707 },
  { name: "Hyderabad", latitude: 17.385, longitude: 78.4867 },
  { name: "London", latitude: 51.5072, longitude: -0.1276 },
  { name: "New York", latitude: 40.7128, longitude: -74.006 }
];
const emailPattern = /^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/;
const employeeIdPattern = /^(?:[A-Z]{2}-\d{3}|[A-Z]{2,6}-(?:CHN|BNG|HYD)-\d{3}|DEMO-[A-F0-9]{12})$/;
const phonePattern = /^[6-9]\d{9}$/;
const maxAvatarFileSize = 5 * 1024 * 1024;
const supportedAvatarTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

async function createAvatarDataUrl(file) {
  const imageUrl = URL.createObjectURL(file);

  try {
    const image = new Image();
    await new Promise((resolve, reject) => {
      image.onload = resolve;
      image.onerror = () => reject(new Error("This image could not be opened."));
      image.src = imageUrl;
    });

    const { naturalWidth, naturalHeight } = image;
    if (!naturalWidth || !naturalHeight || Math.max(naturalWidth, naturalHeight) > 8192) {
      throw new Error("Choose an image with dimensions no larger than 8192 × 8192.");
    }

    const cropSize = Math.min(naturalWidth, naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = 512;
    canvas.height = 512;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Your browser could not process this image.");

    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(
      image,
      (naturalWidth - cropSize) / 2,
      (naturalHeight - cropSize) / 2,
      cropSize,
      cropSize,
      0,
      0,
      canvas.width,
      canvas.height
    );

    const avatar = canvas.toDataURL("image/jpeg", 0.84);
    if (avatar === "data:,") throw new Error("This image could not be processed.");
    return avatar;
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}

function JobTitleSelect({ value, onChange }) {
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(
    Math.max(0, jobTitles.indexOf(value))
  );
  const dropdownRef = useRef(null);
  const triggerRef = useRef(null);
  const optionRefs = useRef([]);
  const displayedValue = retiredJobTitles.has(value) ? "" : value;
  const activeOptionId = isOpen && activeIndex >= 0
    ? `profile-job-title-option-${activeIndex}`
    : undefined;

  useEffect(() => {
    const closeOnOutsidePointer = (event) => {
      if (!dropdownRef.current?.contains(event.target)) setIsOpen(false);
    };

    document.addEventListener("pointerdown", closeOnOutsidePointer);
    return () => document.removeEventListener("pointerdown", closeOnOutsidePointer);
  }, []);

  const focusOption = (index) => {
    const boundedIndex = Math.max(0, Math.min(index, jobTitles.length - 1));
    setActiveIndex(boundedIndex);
    requestAnimationFrame(() => {
      const option = optionRefs.current[boundedIndex];
      option?.focus();
      option?.scrollIntoView({ block: "nearest" });
    });
  };

  const openOptions = () => {
    const selectedIndex = jobTitles.indexOf(displayedValue);
    const nextIndex = selectedIndex >= 0 ? selectedIndex : 0;
    setActiveIndex(nextIndex);
    setIsOpen(true);
    requestAnimationFrame(() => {
      const option = optionRefs.current[nextIndex];
      option?.focus();
      option?.scrollIntoView({ block: "nearest" });
    });
  };

  const closeOptions = (returnFocus = false) => {
    setIsOpen(false);
    if (returnFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  };

  const selectOption = (jobTitle) => {
    onChange(jobTitle);
    closeOptions(true);
  };

  const handleTriggerKeyDown = (event) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!isOpen) {
        openOptions();
        return;
      }

      focusOption(activeIndex + (event.key === "ArrowDown" ? 1 : -1));
    } else if (event.key === "Escape" && isOpen) {
      event.preventDefault();
      closeOptions(true);
    }
  };

  const handleOptionKeyDown = (event, index) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      focusOption(index + 1);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      focusOption(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      focusOption(0);
    } else if (event.key === "End") {
      event.preventDefault();
      focusOption(jobTitles.length - 1);
    } else if (event.key === "Escape") {
      event.preventDefault();
      closeOptions(true);
    } else if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectOption(jobTitles[index]);
    }
  };

  return (
    <div className="profile-job-title-control" ref={dropdownRef}>
      <button
        ref={triggerRef}
        type="button"
        className="profile-job-title-trigger"
        role="combobox"
        aria-label="Job title"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
        aria-controls="profile-job-title-options"
        aria-activedescendant={activeOptionId}
        onClick={() => isOpen ? closeOptions() : openOptions()}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className={displayedValue ? "" : "profile-job-title-placeholder"}>
          {displayedValue || "Select a job title"}
        </span>
        <ChevronDown className={isOpen ? "profile-job-title-chevron is-open" : "profile-job-title-chevron"} size={16} aria-hidden="true" />
      </button>
      {isOpen && (
        <div
          className="profile-job-title-options"
          id="profile-job-title-options"
          role="listbox"
          aria-label="Job title options"
        >
          {jobTitles.map((jobTitle, index) => (
            <button
              ref={(element) => { optionRefs.current[index] = element; }}
              type="button"
              className={`profile-job-title-option${value === jobTitle ? " is-selected" : ""}`}
              id={`profile-job-title-option-${index}`}
              role="option"
              aria-selected={value === jobTitle}
              tabIndex={activeIndex === index ? 0 : -1}
              key={jobTitle}
              onFocus={() => setActiveIndex(index)}
              onKeyDown={(event) => handleOptionKeyDown(event, index)}
              onClick={() => selectOption(jobTitle)}
            >
              {jobTitle}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

function findNearestOffice({ latitude, longitude }) {
  const toRadians = (degrees) => degrees * Math.PI / 180;
  const distances = officeLocations.map((office) => {
    const latitudeDelta = toRadians(office.latitude - latitude);
    const longitudeDelta = toRadians(office.longitude - longitude);
    const arc = Math.sin(latitudeDelta / 2) ** 2 +
      Math.cos(toRadians(latitude)) *
      Math.cos(toRadians(office.latitude)) *
      Math.sin(longitudeDelta / 2) ** 2;
    const distance = 6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc));
    return { name: office.name, distance };
  }).sort((first, second) => first.distance - second.distance);

  return distances[0]?.distance <= 250 ? distances[0].name : "";
}

function Profile() {
  const [profile, setProfile] = useState(readProfile);
  const [avatarFlipped, setAvatarFlipped] = useState(false);
  const [avatarError, setAvatarError] = useState("");
  const [profileUpdateKey, setProfileUpdateKey] = useState(0);
  const [saved, setSaved] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [phoneTouched, setPhoneTouched] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [locationPending, setLocationPending] = useState(false);
  const [locationNotice, setLocationNotice] = useState({ message: "", isError: false });
  const avatarInputRef = useRef(null);
  const profileBio = typeof profile.bio === "string" ? profile.bio : "";
  const normalizedPhone = profile.phone.replace(/\D/g, "");
  const phoneNumber = normalizedPhone.length === 12 && normalizedPhone.startsWith("91")
    ? normalizedPhone.slice(2)
    : normalizedPhone.slice(0, 10);
  const isEmployeeProfile = profile.role === "Employee";
  const isAdminProfile = profile.role === "Admin";
  const isPhoneValid = !phoneNumber || phonePattern.test(phoneNumber);
  const completionFields = [
    profile.name.trim(),
    emailPattern.test(profile.email.trim()),
    ...(isEmployeeProfile ? [employeeIdPattern.test(profile.employeeId)] : []),
    Boolean(profile.jobTitle) && !retiredJobTitles.has(profile.jobTitle),
    profile.role,
    profile.location,
    isAdminProfile ? profile.updatedDate : profile.joinedDate,
    phoneNumber,
    profileBio.trim()
  ];
  const profileCompletion = Math.round(
    completionFields.filter(Boolean).length / completionFields.length * 100
  );

  useEffect(() => {
    let active = true;
    apiClient.get("/profile/")
      .then((response) => {
        if (!active) return;
        const account = response.data.data;
        const roleLabels = { admin: "Admin", management: "Management", employee: "Employee" };
        setProfile((current) => ({
          ...current,
          ...account,
          role: roleLabels[account.role] || account.role,
          employeeId: String(account.employeeId || "").replace(/^LUX-/, ""),
          avatar: account.avatar || ""
        }));
      })
      .catch((error) => {
        console.error("Could not load the account profile.", error);
        if (active) setSaveError(getApiErrorMessage(error));
      });
    return () => { active = false; };
  }, []);

  const updateField = (event) => {
    const value = event.target.name === "phone"
      ? event.target.value.replace(/\D/g, "").slice(0, 10)
      : event.target.value;
    setProfile((current) => ({
      ...current,
      [event.target.name]: value
    }));
    if (event.target.name === "phone") setPhoneTouched(true);
    setProfileUpdateKey((key) => key + 1);
    setSaved(false);
    if (event.target.name === "location") {
      setLocationNotice({ message: "", isError: false });
    }
  };

  const updateJobTitle = (jobTitle) => {
    setProfile((current) => ({ ...current, jobTitle }));
    setProfileUpdateKey((key) => key + 1);
    setSaved(false);
  };

  const updateAvatar = async (event) => {
    const input = event.currentTarget;
    const [file] = input.files || [];
    input.value = "";
    if (!file) return;

    if (!supportedAvatarTypes.has(file.type)) {
      setAvatarError("Choose a JPG, PNG, or WebP image.");
      return;
    }
    if (file.size > maxAvatarFileSize) {
      setAvatarError("Choose an image smaller than 5 MB.");
      return;
    }

    try {
      const avatar = await createAvatarDataUrl(file);
      setProfile((current) => ({ ...current, avatar }));
      setAvatarError("");
      setSaved(false);
      setSaveError("");
    } catch (error) {
      console.error("Could not process profile photo.", error);
      setAvatarError(
        error instanceof Error
          ? error.message
          : "This image could not be processed. Please choose another."
      );
    }
  };

  const removeAvatar = () => {
    setProfile((current) => ({ ...current, avatar: "" }));
    setAvatarError("");
    setSaved(false);
    setSaveError("");
  };

  const useCurrentLocation = () => {
    if (!navigator.geolocation) {
      setLocationNotice({
        message: "Location access is unavailable in this browser. Choose a location manually.",
        isError: true
      });
      return;
    }

    setLocationPending(true);
    setLocationNotice({ message: "Requesting location permission…", isError: false });

    try {
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => {
          setLocationPending(false);
          const nearestOffice = findNearestOffice(coords);
          if (!nearestOffice) {
            setLocationNotice({
              message: "No supported office is nearby. Please choose a location manually.",
              isError: true
            });
            return;
          }

          setProfile((current) => ({ ...current, location: nearestOffice }));
          setProfileUpdateKey((key) => key + 1);
          setSaved(false);
          setLocationNotice({
            message: `Suggested ${nearestOffice}. You can change it below.`,
            isError: false
          });
        },
        (error) => {
          setLocationPending(false);
          const message = error.code === 1
            ? "Location permission was denied. Choose a location manually or allow access in browser settings."
            : error.code === 3
              ? "Location request timed out. Please try again or choose a location manually."
              : "Could not detect your location. Please choose a location manually.";
          setLocationNotice({ message, isError: true });
        },
        { enableHighAccuracy: false, maximumAge: 60_000, timeout: 12_000 }
      );
    } catch (error) {
      console.error("Could not request the current location.", error);
      setLocationPending(false);
      setLocationNotice({
        message: "Could not start location detection. Please choose a location manually.",
        isError: true
      });
    }
  };

  const saveProfile = async (event) => {
    event.preventDefault();
    setPhoneTouched(true);
    if (
      !profile.name.trim() ||
      !emailPattern.test(profile.email.trim()) ||
      !isPhoneValid
    ) return;

    setIsSaving(true);
    try {
      const profileToSave = {
        ...profile,
        email: profile.email.trim(),
        phone: phoneNumber.trim()
      };
      const [firstName = "", ...lastNameParts] = profileToSave.name.trim().split(/\s+/);
      const response = await apiClient.patch("/profile/", {
        firstName,
        lastName: lastNameParts.join(" "),
        jobTitle: profileToSave.jobTitle,
        phone: profileToSave.phone,
        location: profileToSave.location,
        bio: profileToSave.bio,
        avatar: profileToSave.avatar
      });
      const account = response.data.data;
      const roleLabels = { admin: "Admin", management: "Management", employee: "Employee" };
      const savedProfile = {
        ...profileToSave,
        ...account,
        role: roleLabels[account.role] || account.role,
        employeeId: String(account.employeeId || "").replace(/^LUX-/, ""),
        avatar: account.avatar || ""
      };
      persistProfile(savedProfile);
      setProfile(savedProfile);
      setSaveError("");
      setSaved(true);
    } catch (error) {
      console.error("Could not save profile.", error);
      setSaveError(getApiErrorMessage(error));
      setSaved(false);
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="profile-page">
      <div className="page-heading">
        <div className="profile-welcome">
          <h1><Sparkles className="profile-heading-sparkle" size={22} /> My Profile</h1>
          <p>Keep your details current so Lux Service Now feels like yours.</p>
        </div>
      </div>

      <form className="profile-card" onSubmit={saveProfile}>
        {profileUpdateKey > 0 && (
          <span
            key={profileUpdateKey}
            className="profile-update-border"
            aria-hidden="true"
          />
        )}
        <section className="profile-hero">
          <div className="profile-hero-orb profile-hero-orb-one" aria-hidden="true" />
          <div className="profile-hero-orb profile-hero-orb-two" aria-hidden="true" />
          <div className="profile-hero-identity">
            <div className="profile-avatar-group">
              <button
                type="button"
                className={`profile-avatar-shell ${avatarFlipped ? "is-flipped" : ""}`}
                aria-label={avatarFlipped ? "Show profile avatar" : "Flip profile avatar"}
                aria-pressed={avatarFlipped}
                onClick={() => setAvatarFlipped((flipped) => !flipped)}
              >
                <span className="profile-avatar-flipper">
                  <span
                    className={`profile-page-avatar profile-avatar-face profile-avatar-front${profile.avatar ? " has-photo" : ""}`}
                    aria-hidden="true"
                  >
                    {profile.avatar ? (
                      <img className="profile-avatar-image" src={profile.avatar} alt="" />
                    ) : (
                      profile.name.trim().charAt(0).toUpperCase() || <UserRound size={28} />
                    )}
                  </span>
                  <span className="profile-page-avatar profile-avatar-face profile-avatar-back" aria-hidden="true">
                    <Sparkles size={27} />
                  </span>
                </span>
                <span className="profile-avatar-status" aria-hidden="true" />
              </button>
              <div className="profile-avatar-controls">
                <input
                  ref={avatarInputRef}
                  className="profile-avatar-input"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  aria-label="Choose a profile photo"
                  onChange={updateAvatar}
                  hidden
                />
                <button
                  type="button"
                  className="profile-avatar-control"
                  onClick={() => avatarInputRef.current?.click()}
                >
                  <Camera size={13} aria-hidden="true" />
                  Change photo
                </button>
                {profile.avatar && (
                  <button
                    type="button"
                    className="profile-avatar-control is-remove"
                    onClick={removeAvatar}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                    Remove
                  </button>
                )}
              </div>
              <small className={`profile-avatar-hint${avatarError ? " is-error" : ""}`} role={avatarError ? "alert" : undefined}>
                {avatarError || "JPG, PNG, or WebP · max 5 MB"}
              </small>
            </div>
            <div className="profile-hero-copy">
              <span className="profile-hero-eyebrow"><Sparkles size={14} /> YOUR SERVICE PROFILE</span>
              <h2>{profile.name || "Your profile"}</h2>
              <p>{retiredJobTitles.has(profile.jobTitle) ? "Add a job title to your profile" : profile.jobTitle || "Add a job title to your profile"}</p>
              <div className="profile-hero-tags">
                <span><UserRound size={13} /> {profile.role}</span>
                {isEmployeeProfile && (
                  <span>
                    {profile.employeeId.startsWith("DEMO-") ? "" : <span className="profile-hero-id-prefix">LUX-</span>}
                    {profile.employeeId}
                  </span>
                )}
                <span><MapPin size={13} /> {profile.location}</span>
              </div>
            </div>
          </div>

          <div className="profile-completion">
            <div className="profile-completion-copy">
              <span>Profile completeness</span>
              <strong>{profileCompletion}%</strong>
            </div>
            <div
              className="profile-completion-track"
              role="progressbar"
              aria-label="Profile completeness"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={profileCompletion}
            >
              <span style={{ width: `${profileCompletion}%` }} />
            </div>
            <small>Keep your details fresh and up to date.</small>
          </div>
        </section>

        <section className="profile-details-group">
          <div className="profile-section-heading">
            <span className="profile-section-icon"><UserRound size={17} /></span>
            <div>
              <span className="profile-section-kicker">01 / PERSONAL</span>
              <h3>Personal details</h3>
              <p>Your contact information and account identity.</p>
            </div>
            <Sparkles className="profile-section-sparkle" size={18} />
          </div>

          <div className="profile-fields">
            <label>
              <span>Full name</span>
              <input
                name="name"
                type="text"
                value={profile.name}
                onChange={updateField}
                required
              />
            </label>
            {isEmployeeProfile && (
              <label>
                <span>Employee ID</span>
                <div className="profile-id-control">
                  {!profile.employeeId.startsWith("DEMO-") && <span aria-hidden="true">LUX-</span>}
                  <input
                    name="employeeId"
                    type="text"
                    value={profile.employeeId}
                    readOnly
                  />
                </div>
              </label>
            )}
            <label>
              <span>Email address</span>
              <input
                name="email"
                type="email"
                value={profile.email}
                readOnly
                required
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
              />
            </label>
            <label>
              <span>Phone number</span>
              <div className="profile-phone-control">
                <span aria-hidden="true">+91</span>
                <input
                  name="phone"
                  type="tel"
                  inputMode="numeric"
                  value={phoneNumber}
                  onChange={updateField}
                  maxLength={10}
                  placeholder="98765 43210"
                  autoComplete="tel-national"
                  aria-invalid={phoneTouched && !isPhoneValid}
                />
              </div>
              {phoneTouched && !isPhoneValid && (
                <small className="profile-field-error" role="alert">
                  Enter 10 digits starting with 6, 7, 8, or 9.
                </small>
              )}
            </label>
          </div>
        </section>

        <section className="profile-details-group">
          <div className="profile-section-heading">
            <span className="profile-section-icon"><BriefcaseBusiness size={17} /></span>
            <div>
              <span className="profile-section-kicker">02 / WORK</span>
              <h3>Work profile</h3>
              <p>Your role and where you connect with the team.</p>
            </div>
            <BriefcaseBusiness className="profile-section-sparkle" size={18} />
          </div>

          <div className="profile-fields">
            <label className="profile-job-title-field">
              <span>Job title</span>
              <JobTitleSelect
                value={profile.jobTitle}
                onChange={updateJobTitle}
              />
            </label>
            <label>
              <span>Role</span>
              <select name="role" value={profile.role} disabled>
                {roles.map((role) => (
                  <option key={role}>{role}</option>
                ))}
              </select>
            </label>
            <label>
              <span>Work location</span>
              <div className="profile-location-control">
                <select name="location" value={profile.location} onChange={updateField}>
                  {locations.map((location) => (
                    <option key={location}>{location}</option>
                  ))}
                </select>
                <button type="button" onClick={useCurrentLocation} disabled={locationPending}>
                  <MapPin size={15} />
                  {locationPending ? "Detecting…" : "Use current location"}
                </button>
              </div>
              <small className="profile-location-hint">
                Location permission is requested only when you use this button; coordinates are processed locally.
              </small>
              {locationNotice.message && (
                <small
                  className={`profile-location-status ${locationNotice.isError ? "is-error" : ""}`}
                  role="status"
                >
                  {locationNotice.message}
                </small>
              )}
            </label>
            <label>
              <span>{isAdminProfile ? "Updated date" : "Joined date"}</span>
              <div className="profile-date-control">
                <CalendarDays size={16} aria-hidden="true" />
                {isAdminProfile ? (
                  <input name="updatedDate" type="date" value={profile.updatedDate} disabled />
                ) : (
                  <input name="joinedDate" type="date" value={profile.joinedDate} onChange={updateField} />
                )}
              </div>
            </label>
          </div>
        </section>

        <section className="profile-details-group profile-about-group">
          <div className="profile-section-heading">
            <span className="profile-section-icon"><Mail size={17} /></span>
            <div>
              <span className="profile-section-kicker">03 / ABOUT</span>
              <h3>A little about you</h3>
              <p>Add a short introduction for your teammates.</p>
            </div>
            <Sparkles className="profile-section-sparkle" size={18} />
          </div>
          <div className="profile-fields">
            <label className="profile-bio-field">
              <span>About me</span>
              <textarea
                name="bio"
                value={profileBio}
                onChange={updateField}
                maxLength={280}
                rows={3}
                placeholder="Share a little about your role and what you work on."
              />
              <small>{profileBio.length}/280 characters</small>
            </label>
          </div>
        </section>

        <div className="profile-footer">
          <span role="status" className={saveError ? "profile-save-error" : ""}>
            {saveError || (saved ? "Profile saved." : "")}
          </span>
          <button type="submit" disabled={isSaving}>
            <Save size={16} /> {isSaving ? "Saving…" : "Save profile"}
          </button>
        </div>
      </form>
    </div>
  );
}

export default Profile;
