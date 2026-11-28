import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import { getAuth, onAuthStateChanged, signInWithEmailAndPassword, signOut } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import { getDatabase, ref, set, onValue } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";

const firebaseConfig = {
    apiKey: "AIzaSyCDPn4CxfrOmr0FPkZzdVSfOWZGplbxr6s",
    authDomain: "nexus-university-117c8.firebaseapp.com",
    databaseURL: "https://nexus-university-117c8-default-rtdb.firebaseio.com",
    projectId: "nexus-university-117c8",
    storageBucket: "nexus-university-117c8.firebasestorage.app",
    messagingSenderId: "505872467268",
    appId: "1:505872467268:web:e39d092366f8e49ead0311"
};

const defaults = {
    announcement: "Welcome to Nexus University Library — browse books, guides, and past papers freely.",
    orgName: "NEXUS UNIVERSITY",
    motto: "Exploring Infinity • Knowledge & Innovation",
    subbarTitle: "Library Services",
    aboutHeading: "About Nexus Library",
    aboutText1: "Library services support learning, teaching, and research across Nexus University by providing textbooks, reference materials, lecture notes, and past examination papers with open guest access.",
    aboutText2: "The library provides a quiet, structured study environment alongside digital resources so students can read in-browser or download materials quickly.",
    newsText: "Open digital library catalog is live on port 8083. Add PDFs, past papers, and unit notes using the catalog manager.",
    contactInfo: "P.O. Box 67, Kerugoya, Kirinyaga County, Kenya\nEmail: kimpheneas@gmail.com\nTel / WhatsApp: +254 701 202 182",
    footerCopyright: "Copyright © 2026 Nexus University of Science & Technology. All Rights Reserved.",
    cards: [
        { badge: "E-BOOKS", title: "Digital Textbooks", desc: "Read and download core textbooks directly.", url: "#resources-section" },
        { badge: "JOURNALS", title: "E-Journals & Articles", desc: "Academic papers and research references.", url: "#resources-section" },
        { badge: "EXAMS", title: "Past Papers", desc: "CATs, end-semester exams, and revision sets.", url: "#resources-section" },
        { badge: "CATALOG", title: "Library Catalogue", desc: "Browse all indexed books and categories.", url: "#resources-section" },
        { badge: "REPO", title: "Institutional Repository", desc: "Student projects, notes, and guides.", url: "#resources-section" }
    ],
    guides: [
        { label: "E-Resources Access Guide", url: "#resources-section" },
        { label: "Past Exams Access Guide", url: "#resources-section" },
        { label: "Repository & Notes Guide", url: "#resources-section" },
        { label: "Catalog Search Guide", url: "#resources-section" }
    ]
};
const app = initializeApp(firebaseConfig);
const firebaseAuth = getAuth(app);
const database = getDatabase(app);
const libraryRef = ref(database, "library/state");
const status = document.getElementById("adm-status");
let state = structuredClone(defaults);
let loaded = false;
let firebaseUser = null;

function showStatus(message, error = false) {
    status.textContent = message;
    status.dataset.state = error ? "error" : "success";
}
function setValue(id, value) { document.getElementById(id).value = value ?? ""; }
function readInputs() {
    for (const key of ["announcement", "orgName", "motto", "subbarTitle", "aboutHeading", "aboutText1", "aboutText2", "newsText", "contactInfo"]) {
        state[key] = document.getElementById(`adm-${key}`).value.trim();
    }
    state.guides = document.getElementById("adm-guides").value.split("\n")
        .map(line => line.split("|").map(part => part.trim()))
        .filter(parts => parts.some(Boolean))
        .map(([label = "", url = ""]) => ({ label, url }));
}
function renderCards() {
    const list = document.getElementById("adm-cards-list");
    list.replaceChildren();
    (state.cards || []).forEach((card, index) => {
        const row = document.createElement("div");
        row.className = "card-item";
        const text = document.createElement("div");
        const title = document.createElement("strong");
        title.textContent = `[${card.badge}] ${card.title}`;
        const desc = document.createElement("span");
        desc.textContent = ` — ${card.desc}`;
        const url = document.createElement("small");
        url.textContent = card.url;
        text.append(title, desc, document.createElement("br"), url);
        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "btn-danger";
        remove.textContent = "Delete";
        remove.setAttribute("aria-label", `Delete ${card.title}`);
        remove.addEventListener("click", () => {
            readInputs();
            state.cards.splice(index, 1);
            renderCards();
            showStatus("Card removed from the draft. Publish to update the live library.");
        });
        row.append(text, remove);
        list.append(row);
    });
}
function fillInputs() {
    for (const key of ["announcement", "orgName", "motto", "subbarTitle", "aboutHeading", "aboutText1", "aboutText2", "newsText", "contactInfo"]) {
        setValue(`adm-${key}`, state[key]);
    }
    setValue("adm-guides", (state.guides || []).map(guide => `${guide.label} | ${guide.url}`).join("\n"));
    renderCards();
}
async function publish() {
    if (!sessionStorage.getItem("nexusAdminToken")) {
        return showStatus("Sign in to the admin dashboard before publishing library changes.", true);
    }
    if (!firebaseUser) return showStatus("Connect an authorized Firebase account before publishing.", true);
    if (!loaded) return showStatus("Waiting for Firebase library data to load.", true);
    readInputs();
    const button = document.getElementById("adm-publish-btn");
    button.disabled = true;
    showStatus("Publishing to Firebase…");
    try {
        await set(libraryRef, state);
        showStatus("Published to Firebase. The public library updates live.");
    } catch (error) {
        showStatus(`Publish failed: ${error.message}`, true);
    } finally {
        button.disabled = false;
    }
}

onValue(libraryRef, snapshot => {
    if (snapshot.exists()) state = { ...structuredClone(defaults), ...snapshot.val() };
    else state = structuredClone(defaults);
    loaded = true;
    fillInputs();
    showStatus(snapshot.exists() ? "Live Firebase library settings loaded." : "Default library loaded. Publish to create live Firebase settings.");
}, error => showStatus(`Could not load Firebase library settings: ${error.message}`, true));

onAuthStateChanged(firebaseAuth, user => {
    firebaseUser = user;
    const authStatus = document.getElementById("adm-firebase-auth-status");
    const signIn = document.getElementById("adm-firebase-signin");
    const signOutButton = document.getElementById("adm-firebase-signout");
    const password = document.getElementById("adm-firebase-password");
    if (user) {
        authStatus.textContent = `Firebase connected as ${user.email || "authorized user"}.`;
        signIn.hidden = true;
        signOutButton.hidden = false;
        password.value = "";
    } else {
        authStatus.textContent = "Sign in with an authorized Firebase account to publish live library changes.";
        signIn.hidden = false;
        signOutButton.hidden = true;
    }
});

document.getElementById("adm-firebase-auth-form").addEventListener("submit", async event => {
    event.preventDefault();
    const button = document.getElementById("adm-firebase-signin");
    button.disabled = true;
    try {
        await signInWithEmailAndPassword(
            firebaseAuth,
            document.getElementById("adm-firebase-email").value.trim(),
            document.getElementById("adm-firebase-password").value
        );
    } catch (error) {
        document.getElementById("adm-firebase-auth-status").textContent = `Firebase sign-in failed: ${error.message}`;
    } finally {
        button.disabled = false;
    }
});
document.getElementById("adm-firebase-signout").addEventListener("click", async () => {
    try {
        await signOut(firebaseAuth);
    } catch (error) {
        document.getElementById("adm-firebase-auth-status").textContent = `Firebase sign-out failed: ${error.message}`;
    }
});
window.addEventListener("nexus-admin-logout", () => {
    signOut(firebaseAuth).catch(error => {
        document.getElementById("adm-firebase-auth-status").textContent = `Firebase sign-out failed: ${error.message}`;
    });
});

document.getElementById("adm-publish-btn").addEventListener("click", publish);
document.getElementById("adm-reload-library").addEventListener("click", () => {
    if (!loaded) return showStatus("Waiting for Firebase library data to load.", true);
    fillInputs();
    showStatus("Draft discarded. Current live data restored.");
});
document.getElementById("adm-add-card").addEventListener("submit", event => {
    event.preventDefault();
    if (!loaded) return showStatus("Waiting for Firebase library data to load.", true);
    readInputs();
    state.cards ||= [];
    state.cards.push({
        badge: document.getElementById("c-badge").value.trim().toUpperCase(),
        title: document.getElementById("c-title").value.trim(),
        desc: document.getElementById("c-desc").value.trim(),
        url: document.getElementById("c-url").value.trim()
    });
    event.currentTarget.reset();
    renderCards();
    showStatus("Card added to the draft. Publish to update the live library.");
});
window.loadLibraryAdmin = () => {};



