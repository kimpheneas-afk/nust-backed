(function () {
  const localHosts = ["localhost", "127.0.0.1", "development.localhost"];
  const isLocal = localHosts.includes(window.location.hostname);
  const runtime = window.RUNTIME_CONFIG || {};
  const configuredApiBase = (runtime.apiBaseUrl || window.NEXUS_API_BASE_URL || "").trim();

  const apiBaseUrl = configuredApiBase || (isLocal ? "http://localhost:5000/api" : "");

  window.NEXUS_SERVICES = {
    isLocal,
    apiBaseUrl,
    keycloakBaseUrl: runtime.keycloakBaseUrl || (isLocal ? "http://localhost:8180" : ""),
    elearningUrl: runtime.elearningUrl || (isLocal ? "http://development.localhost:8080/login?redirect-to=/studio" : ""),
    frappeBaseUrl: runtime.frappeBaseUrl || (isLocal ? "http://development.localhost:8000" : ""),
    studentPortalUrl: runtime.studentPortalUrl || (isLocal ? "http://development.localhost:8000/edu-portal" : ""),
    erpnextUrl: runtime.erpnextUrl || (isLocal ? "http://development.localhost:8000/app" : ""),
    libraryCatalogUrl: runtime.libraryCatalogUrl || (isLocal ? "http://localhost:8083/?data=root&sort_param=stored" : "#resources-section")
  };
})();
