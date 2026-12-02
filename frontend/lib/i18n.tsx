"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";

export type Lang = "lt" | "en";

const LANG_KEY = "sharanrent_lang";

export const translations = {
  lt: {
    nav: {
      browse: "Automobiliai",
      myBookings: "Mano rezervacijos",
      dashboard: "Autoparkas",
      logout: "Atsijungti",
      login: "Prisijungti",
      signup: "Registruotis",
    },
    home: {
      eyebrow: "Nr. 001 — VW Sharan autoparkas",
      headlineMain: "Patikimi 7 vietų VW Sharan.",
      headlineSub: "Išsirinkite automobilį ir rezervuokite internetu.",
      subtitle:
        "Peržiūrėkite mūsų autoparko VW Sharan automobilių nuotraukas, komplektacijas ir laisvas datas. Jokio skambinimo ar laukimo — rezervuokite iš karto.",
      searchPlaceholder: "Ieškoti pagal miestą, pavadinimą ar komplektaciją…",
      searchBtn: "Ieškoti",
      filterAll: "Visi",
      filterAuto: "Automatas",
      filterManual: "Mechaninė",
      filterRoofBox: "Su stogo bagažine",
      filterDriver: "Su vairuotoju",
      sectionTitle: "VW Sharan automobiliai",
      fleetCount: (cars: number, photos: number) =>
        `${cars} ${cars === 1 ? "automobilis" : cars < 10 ? "automobiliai" : "automobilių"} · ${photos} nuotr.`,
      loading: "Kraunamas autoparkas…",
      loadError: "Nepavyko užkrauti automobilių. Patikrinkite, ar veikia serveris.",
      emptyPrefix: "Automobilių pagal šią paiešką nerasta. ",
      emptyAction: "Pridėkite VW Sharan per autoparko skydelį",
      emptyEmptyPrefix: "Kol kas nėra įkeltų VW Sharan automobilių. ",
      photosComingSoon: "◇ Nuotraukos ruošiamos",
      photoCount: (n: number) => `${n} nuotr. · `,
      viewAndBook: "Peržiūrėti ir rezervuoti →",
    },
    vehicle: {
      backToFleet: "← Visi VW Sharan",
      loading: "Kraunama…",
      notFound: "Automobilis nerastas.",
      galleryTitle: "Automobilio nuotraukos",
      galleryCount: (n: number) => `${n} nuotr.`,
      noPhotos: "AUTOMOBILIO NUOTRAUKŲ DAR NĖRA",
      photoAlt: "VW Sharan nuotrauka",
      packagesTitle: "Nuomos tarifai ir paketai",
      noPackages: "Šiam automobiliui dar nepridėta nuomos tarifų.",
      perDay: "/ para",
      bookTitle: "Rezervuoti automobilį",
      pickupDate: "Paėmimo data",
      returnDate: "Grąžinimo data",
      pickupTime: "Paėmimo laikas",
      checkingDates: "Tikrinamas užimtumas…",
      availableMsg: "Automobilis laisvas pasirinktomis dienomis",
      unavailableMsg: "Šiomis dienomis automobilis užimtas. Pasirinkite kitas datas.",
      closedMsg: "Pasirinktą dieną automobilis neišduodamas.",
      bookedDatesTitle: "Artimiausios užimtos datos:",
      daysLabel: (days: number) =>
        `${days} ${days === 1 ? "para" : days < 10 ? "paros" : "parų"}`,
      totalLabel: "Bendra nuomos kaina",
      bookingSuccess: "Rezervacija patvirtinta! Išsaugota jūsų paskyroje.",
      bookingError: "Nepavyko atlikti rezervacijos. Pabandykite kitas datas.",
      bookingBtnBusy: "Rezervuojama…",
      loginToBook: "Prisijunkite, kad rezervuotumėte",
      confirmBooking: (price: string) => `Patvirtinti rezervaciją · ${price}`,
      choosePackageFirst: "Pasirinkite nuomos tarifą, kad matytumėte užimtumą.",
      ownerNotice:
        "Esate prisijungę kaip autoparko savininkas — rezervacijos paprastai atliekamos per kliento paskyrą.",
      prev: "Ankstesnė",
      next: "Kita",
    },
    bookings: {
      title: "Mano rezervacijos",
      loading: "Kraunama…",
      empty: "Rezervacijų dar neturite. Išsirinkite VW Sharan pradiniame puslapyje.",
      pickup: "Paėmimas",
      returnAt: "Grąžinimas",
      cancel: "Atšaukti",
      cancelling: "Atšaukiama…",
      statuses: {
        confirmed: "Patvirtinta",
        pending: "Laukiama",
        cancelled: "Atšaukta",
        completed: "Įvykdyta",
        no_show: "Neatvyko",
      },
    },
    auth: {
      welcomeBack: "Sveiki sugrįžę",
      loginTitle: "Prisijungti",
      email: "El. paštas",
      password: "Slaptažodis",
      loggingIn: "Jungiamasi…",
      loginBtn: "Prisijungti",
      noAccount: "Dar neturite paskyros?",
      signUpLink: "Registruotis",
      newHere: "Naujas vartotojas",
      registerTitle: "Sukurti paskyrą",
      roleLabel: "Registruojuosi kaip",
      roleCustomer: "Nuomininkas (klientas)",
      roleOwner: "Autoparko savininkas",
      fullName: "Vardas ir pavardė",
      creatingAccount: "Kuriama paskyra…",
      signUpBtn: "Registruotis",
      hasAccount: "Jau turite paskyrą?",
      loginLink: "Prisijungti",
      genericError: "Įvyko klaida. Bandykite dar kartą.",
    },
    dashboard: {
      loading: "Kraunama…",
      eyebrow: "Autoparko valdymas",
      addCarBtn: "+ Pridėti VW Sharan",
      cancelNewBtn: "Atšaukti",
      createEyebrow: "Naujas automobilis",
      createTitle: "Pridėti VW Sharan į autoparką",
      createSub:
        "Visos savaitės dienos (Pr–Sk 08:00–20:00) bus įjungtos automatiškai. Beliks pridėti nuomos tarifą ir nuotraukas.",
      carName: "Automobilio pavadinimas / modelis",
      carNamePlaceholder: "pvz. VW Sharan 2019 2.0 TDI Highline DSG",
      carCategory: "Komplektacija / žymos",
      carCategoryPlaceholder: "pvz. Automatas · 7 vietos · Su stogo bagažine",
      carAddress: "Paėmimo vieta (miestas, adresas)",
      carAddressPlaceholder: "pvz. Vilnius, Savanorių pr. 178",
      carDescription: "Aprašymas",
      carDescriptionPlaceholder: "Kuro sąnaudos, įranga, salono būklė, kelionių sąlygos…",
      creatingCar: "Saugoma…",
      createCarSubmit: "Pridėti automobilį",
      createCarError: "Nepavyko pridėti automobilio.",
      editDetailsTitle: "Automobilio informacija",
      saveChanges: "Išsaugoti pakeitimus",
      saving: "Saugoma…",
      saved: "Išsaugota",
      deleteCar: "Ištrinti automobilį",
      confirmDeleteCar: "Ar tikrai norite ištrinti šį VW Sharan ir visas jo rezervacijas?",
      packagesTitle: "Nuomos tarifai ir paketai",
      addPackageTitle: "Pridėti tarifą",
      packageName: "Tarifo pavadinimas",
      packageNamePlaceholder: "Standartinė paros nuoma",
      packageDesc: "Kas įskaičiuota (nebūtina)",
      packageDescPlaceholder: "KASKO draudimas, 300 km/parą, 7 sėdimos vietos",
      packagePrice: "Paros kaina (€)",
      packagePricePlaceholder: "55.00",
      addPackageBtn: "Pridėti tarifą",
      adding: "Pridedama…",
      deletePackage: "Šalinti",
      hoursTitle: "Paėmimo ir grąžinimo valandos",
      addDayTitle: "Keisti dienos darbo laiką",
      dayLabel: "Savaitės diena",
      opensLabel: "Nuo",
      closesLabel: "Iki",
      saveDayBtn: "Išsaugoti valandas",
      photosTitle: "Automobilio nuotraukos",
      addPhotoTitle: "Įkelti nuotrauką",
      imageFile: "Nuotrauka (JPG, PNG, WEBP)",
      captionLabel: "Aprašas (nebūtina)",
      captionPlaceholder: "VW Sharan salonas ir 7 vietų išdėstymas",
      uploadBtn: "Įkelti nuotrauką",
      uploading: "Įkeliama…",
      vehicleBookingsTitle: "Šio automobilio rezervacijos",
      noVehicleBookings: "Šiam automobiliui kol kas nėra rezervacijų.",
      days: ["Pirmadienis", "Antradienis", "Trečiadienis", "Ketvirtadienis", "Penktadienis", "Šeštadienis", "Sekmadienis"],
    },
  },
  en: {
    nav: {
      browse: "Fleet",
      myBookings: "My bookings",
      dashboard: "Fleet admin",
      logout: "Log out",
      login: "Log in",
      signup: "Sign up",
    },
    home: {
      eyebrow: "No. 001 — VW Sharan fleet ledger",
      headlineMain: "Reliable 7-seat VW Sharan.",
      headlineSub: "Pick your vehicle and book dates on the spot.",
      subtitle:
        "Browse real photos, specs, and open dates across our VW Sharan fleet. No calls, no waiting for a callback.",
      searchPlaceholder: "Search by city, model, or spec…",
      searchBtn: "Search",
      filterAll: "All",
      filterAuto: "Automatic",
      filterManual: "Manual",
      filterRoofBox: "Roof box",
      filterDriver: "With driver",
      sectionTitle: "VW Sharan Fleet",
      fleetCount: (cars: number, photos: number) =>
        `${cars} ${cars === 1 ? "vehicle" : "vehicles"} · ${photos} photos`,
      loading: "Loading fleet…",
      loadError: "Couldn't load vehicles. Is the backend running?",
      emptyPrefix: "No VW Sharan vehicles match your filter. ",
      emptyAction: "Add a vehicle in Fleet admin",
      emptyEmptyPrefix: "No VW Sharan vehicles listed yet. ",
      photosComingSoon: "◇ Photos coming soon",
      photoCount: (n: number) => `${n} photos · `,
      viewAndBook: "View & book →",
    },
    vehicle: {
      backToFleet: "← Back to fleet",
      loading: "Loading…",
      notFound: "Vehicle not found.",
      galleryTitle: "Vehicle gallery",
      galleryCount: (n: number) => `${n} photos`,
      noPhotos: "NO VEHICLE PHOTOS YET",
      photoAlt: "VW Sharan photo",
      packagesTitle: "Rental packages & rates",
      noPackages: "This vehicle hasn't listed any rental packages yet.",
      perDay: "/ day",
      bookTitle: "Book this VW Sharan",
      pickupDate: "Pickup date",
      returnDate: "Return date",
      pickupTime: "Pickup time",
      checkingDates: "Checking availability…",
      availableMsg: "Vehicle is available for the selected dates",
      unavailableMsg: "Unavailable for these dates. Please choose another range.",
      closedMsg: "Pickup/return is closed on a selected weekday.",
      bookedDatesTitle: "Upcoming booked dates:",
      daysLabel: (days: number) => `${days} ${days === 1 ? "day" : "days"}`,
      totalLabel: "Total rental price",
      bookingSuccess: "Booked! Confirmation saved to your account.",
      bookingError: "Couldn't complete the booking. Try different dates.",
      bookingBtnBusy: "Booking…",
      loginToBook: "Log in to book",
      confirmBooking: (price: string) => `Confirm booking · ${price}`,
      choosePackageFirst: "Choose a rental package to check availability.",
      ownerNotice:
        "Signed in as a fleet owner — bookings are typically made under customer accounts.",
      prev: "Previous",
      next: "Next",
    },
    bookings: {
      title: "My bookings",
      loading: "Loading…",
      empty: "No bookings yet. Browse the VW Sharan fleet to reserve your trip.",
      pickup: "Pickup",
      returnAt: "Return",
      cancel: "Cancel",
      cancelling: "Cancelling…",
      statuses: {
        confirmed: "Confirmed",
        pending: "Pending",
        cancelled: "Cancelled",
        completed: "Completed",
        no_show: "No show",
      },
    },
    auth: {
      welcomeBack: "Welcome back",
      loginTitle: "Log in",
      email: "Email",
      password: "Password",
      loggingIn: "Logging in…",
      loginBtn: "Log in",
      noAccount: "No account yet?",
      signUpLink: "Sign up",
      newHere: "New here",
      registerTitle: "Create an account",
      roleLabel: "I am signing up as",
      roleCustomer: "A renter (customer)",
      roleOwner: "Fleet owner",
      fullName: "Full name",
      creatingAccount: "Creating account…",
      signUpBtn: "Sign up",
      hasAccount: "Already have an account?",
      loginLink: "Log in",
      genericError: "Something went wrong. Try again.",
    },
    dashboard: {
      loading: "Loading…",
      eyebrow: "Fleet management",
      addCarBtn: "+ Add VW Sharan",
      cancelNewBtn: "Cancel",
      createEyebrow: "New vehicle",
      createTitle: "Add a VW Sharan to your fleet",
      createSub:
        "All 7 days (Mon–Sun 08:00–20:00) are enabled automatically. Add your daily rates and photos next.",
      carName: "Vehicle name / model",
      carNamePlaceholder: "e.g. VW Sharan 2019 2.0 TDI Highline DSG",
      carCategory: "Specs / tags",
      carCategoryPlaceholder: "e.g. Automatas · 7 vietos · Roof box",
      carAddress: "Pickup location (city, address)",
      carAddressPlaceholder: "e.g. Vilnius, Savanorių pr. 178",
      carDescription: "Description",
      carDescriptionPlaceholder: "Fuel economy, equipment, interior condition, travel terms…",
      creatingCar: "Creating…",
      createCarSubmit: "Add vehicle",
      createCarError: "Couldn't create the vehicle.",
      editDetailsTitle: "Vehicle details",
      saveChanges: "Save changes",
      saving: "Saving…",
      saved: "Saved",
      deleteCar: "Delete vehicle",
      confirmDeleteCar: "Are you sure you want to delete this VW Sharan and its bookings?",
      packagesTitle: "Rental packages & daily rates",
      addPackageTitle: "Add a rental package",
      packageName: "Package name",
      packageNamePlaceholder: "Standard Daily Rental",
      packageDesc: "What's included (optional)",
      packageDescPlaceholder: "Full insurance, 300 km/day, 7 seats",
      packagePrice: "Daily rate (€)",
      packagePricePlaceholder: "55.00",
      addPackageBtn: "Add package",
      adding: "Adding…",
      deletePackage: "Remove",
      hoursTitle: "Pickup & return hours",
      addDayTitle: "Update day hours",
      dayLabel: "Day",
      opensLabel: "Opens",
      closesLabel: "Closes",
      saveDayBtn: "Save hours",
      photosTitle: "Vehicle photos",
      addPhotoTitle: "Upload a photo",
      imageFile: "Image (JPG, PNG, WEBP)",
      captionLabel: "Caption (optional)",
      captionPlaceholder: "VW Sharan 7-seat interior",
      uploadBtn: "Upload photo",
      uploading: "Uploading…",
      vehicleBookingsTitle: "Bookings for this vehicle",
      noVehicleBookings: "No bookings for this vehicle yet.",
      days: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
    },
  },
} as const;

export type TranslationDict = (typeof translations)["lt"] | (typeof translations)["en"];

interface I18nState {
  lang: Lang;
  setLang: (lang: Lang) => void;
  t: TranslationDict;
}

const I18nContext = createContext<I18nState | null>(null);

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>("lt");

  useEffect(() => {
    const stored = window.localStorage.getItem(LANG_KEY);
    if (stored === "lt" || stored === "en") {
      setLangState(stored);
      document.documentElement.lang = stored;
    } else {
      document.documentElement.lang = "lt";
    }
  }, []);

  function setLang(next: Lang) {
    setLangState(next);
    window.localStorage.setItem(LANG_KEY, next);
    document.documentElement.lang = next;
  }

  return (
    <I18nContext.Provider value={{ lang, setLang, t: translations[lang] }}>
      {children}
    </I18nContext.Provider>
  );
}

export function useI18n() {
  const ctx = useContext(I18nContext);
  if (!ctx) throw new Error("useI18n must be used within LanguageProvider");
  return ctx;
}
