window.SITE_API_BASE_URL = "";

(() => {
  const localHosts = new Set(["localhost", "127.0.0.1", "::1", "[::1]"]);

  function isPrivateIPv4(hostname) {
    const octets = hostname.split(".").map(Number);
    if (octets.length !== 4 || octets.some((part) => !Number.isInteger(part) || part < 0 || part > 255)) {
      return false;
    }

    return octets[0] === 10
      || octets[0] === 127
      || (octets[0] === 192 && octets[1] === 168)
      || (octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31);
  }

  window.siteApiFetch = (path, options) => {
    const configuredBase = window.SITE_API_BASE_URL.trim();
    let url = path;

    if (configuredBase) {
      let base;
      try {
        base = new URL(configuredBase);
      } catch {
        return Promise.reject(new Error("قيمة SITE_API_BASE_URL غير صالحة في api-config.js."));
      }

      if (
        !["http:", "https:"].includes(base.protocol)
        || base.username
        || base.password
        || base.pathname !== "/"
        || base.search
        || base.hash
      ) {
        return Promise.reject(new Error("ضع عنوان أصل خادم API فقط في SITE_API_BASE_URL، مثل https://api.example.com."));
      }
      if (window.location.protocol === "https:" && base.protocol !== "https:") {
        return Promise.reject(new Error("يجب أن يستخدم خادم API اتصال HTTPS مع الموقع المنشور."));
      }
      url = new URL(path, base.origin).toString();
    } else if (
      !localHosts.has(window.location.hostname)
      && !isPrivateIPv4(window.location.hostname)
    ) {
      return Promise.reject(new Error(
        "لم يُضبط عنوان خادم Python. عيّن SITE_API_BASE_URL في api-config.js إلى عنوان الخادم الدائم، ثم أعد نشر الموقع."
      ));
    }

    return fetch(url, options);
  };
})();
