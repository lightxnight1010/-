(() => {
  const channelName = document.getElementById("channelName");
  if (channelName) channelName.textContent = window.CHANNEL_DATA.name;

  const scheduleGrid = document.getElementById("scheduleGrid");
  if (scheduleGrid) {
    const storageKey = "channel-site-weekly-schedule";
    const days = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];
    const status = document.getElementById("scheduleStatus");
    const editor = document.getElementById("weeklyScheduleEditor");
    const toggleButton = document.getElementById("toggleWeeklySchedule");
    const closeButton = document.getElementById("closeWeeklySchedule");
    const rows = document.getElementById("weeklyScheduleRows");
    const form = document.getElementById("weeklyScheduleForm");
    const defaultSchedule = days.map((day) => ({
      day,
      detail: window.CHANNEL_DATA.schedule.find((item) => item.day === day)?.detail || ""
    }));

    function setScheduleStatus(message, isError = false) {
      status.textContent = message;
      status.classList.toggle("error", isError);
    }

    function loadSchedule() {
      try {
        const stored = localStorage.getItem(storageKey);
        if (stored === null) return defaultSchedule;
        const parsed = JSON.parse(stored);
        if (!Array.isArray(parsed)) throw new Error("بيانات جدول الأسبوع المحفوظة غير صالحة.");
        return days.map((day) => {
          const item = parsed.find((entry) => entry?.day === day);
          if (item && typeof item.detail !== "string") {
            throw new Error(`بيانات يوم ${day} غير صالحة.`);
          }
          return { day, detail: item?.detail || "" };
        });
      } catch (error) {
        setScheduleStatus(`تعذر تحميل الجدول المحفوظ: ${error.message}`, true);
        return defaultSchedule;
      }
    }

    let schedule = loadSchedule();

    function renderSchedule() {
      const entries = schedule.filter((item) => item.detail.trim());
      if (entries.length === 0) {
        const empty = document.createElement("div");
        empty.className = "page-empty";
        empty.textContent = "لم تُضف مواعيد بعد. اضغط + لكتابة جدول الأسبوع.";
        scheduleGrid.replaceChildren(empty);
        return;
      }

      const cards = entries.map((item) => {
        const card = document.createElement("article");
        card.className = "page-card";
        const day = document.createElement("h2");
        day.textContent = item.day;
        const detail = document.createElement("p");
        detail.className = "muted";
        detail.textContent = item.detail;
        card.append(day, detail);
        return card;
      });
      scheduleGrid.replaceChildren(...cards);
    }

    for (const item of schedule) {
      const row = document.createElement("tr");
      const dayCell = document.createElement("th");
      dayCell.scope = "row";
      dayCell.textContent = item.day;
      const detailCell = document.createElement("td");
      const input = document.createElement("input");
      input.className = "page-input";
      input.type = "text";
      input.maxLength = 200;
      input.value = item.detail;
      input.dataset.day = item.day;
      input.setAttribute("aria-label", `موعد أو ملاحظات يوم ${item.day}`);
      input.placeholder = "اكتب موعد النشر أو الملاحظات";
      detailCell.appendChild(input);
      row.append(dayCell, detailCell);
      rows.appendChild(row);
    }

    toggleButton.addEventListener("click", () => {
      editor.hidden = !editor.hidden;
      toggleButton.setAttribute("aria-expanded", String(!editor.hidden));
      if (!editor.hidden) rows.querySelector("input")?.focus();
    });

    closeButton.addEventListener("click", () => {
      for (const input of rows.querySelectorAll("input[data-day]")) {
        input.value = schedule.find((item) => item.day === input.dataset.day)?.detail || "";
      }
      editor.hidden = true;
      toggleButton.setAttribute("aria-expanded", "false");
      toggleButton.focus();
      setScheduleStatus("أُغلق الجدول دون حفظ التغييرات.");
    });

    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const nextSchedule = [...rows.querySelectorAll("input[data-day]")].map((input) => ({
        day: input.dataset.day,
        detail: input.value.trim()
      }));
      try {
        localStorage.setItem(storageKey, JSON.stringify(nextSchedule));
        schedule = nextSchedule;
        renderSchedule();
        setScheduleStatus("تم حفظ جدول الأسبوع على هذا الجهاز.");
      } catch (error) {
        setScheduleStatus(`تعذر حفظ جدول الأسبوع: ${error.message}`, true);
      }
    });

    renderSchedule();
  }

  const linksGrid = document.getElementById("linksGrid");
  if (!linksGrid) return;
  const linksStorageKey = "channel-site-extra-links";
  const linksStatus = document.getElementById("linksStatus");
  const linkEditor = document.getElementById("linkEditor");
  const toggleLinkForm = document.getElementById("toggleLinkForm");
  const linkForm = document.getElementById("linkForm");
  const linkLabel = document.getElementById("linkLabel");
  const linkUrl = document.getElementById("linkUrl");

  function setLinksStatus(message, isError = false) {
    linksStatus.textContent = message;
    linksStatus.classList.toggle("error", isError);
  }

  function safeLinkUrl(value) {
    try {
      const url = new URL(value.trim());
      return ["http:", "https:"].includes(url.protocol) && !url.username && !url.password
        ? url.href
        : "";
    } catch {
      return "";
    }
  }

  function loadExtraLinks() {
    try {
      const stored = localStorage.getItem(linksStorageKey);
      if (stored === null) return [];
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) throw new Error("صيغة الروابط المحفوظة غير صالحة.");
      return parsed.map((item, index) => {
        const url = safeLinkUrl(typeof item?.url === "string" ? item.url : "");
        if (
          !item
          || typeof item.id !== "string"
          || typeof item.label !== "string"
          || !item.label.trim()
          || !url
        ) {
          throw new Error(`بيانات الرابط رقم ${index + 1} غير صالحة.`);
        }
        return { id: item.id, label: item.label.trim(), url };
      });
    } catch (error) {
      setLinksStatus(`تعذر تحميل الروابط المحفوظة: ${error.message}`, true);
      return [];
    }
  }

  let extraLinks = loadExtraLinks();

  function makeLinkCard(item, removable = false) {
    const card = document.createElement(removable ? "div" : "a");
    card.className = "page-link-card";
    const link = removable ? document.createElement("a") : card;
    if (removable) link.className = "page-link-label";
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.label;

    if (removable) {
      const removeButton = document.createElement("button");
      removeButton.className = "page-link-remove";
      removeButton.type = "button";
      removeButton.textContent = "حذف";
      removeButton.setAttribute("aria-label", `حذف الرابط ${item.label}`);
      removeButton.addEventListener("click", () => {
        const nextLinks = extraLinks.filter((entry) => entry.id !== item.id);
        try {
          localStorage.setItem(linksStorageKey, JSON.stringify(nextLinks));
          extraLinks = nextLinks;
          renderLinks();
          setLinksStatus("تم حذف الرابط.");
        } catch (error) {
          setLinksStatus(`تعذر حذف الرابط: ${error.message}`, true);
        }
      });
      card.append(link, removeButton);
    }
    return card;
  }

  function renderLinks() {
    const officialLinks = window.CHANNEL_DATA.links
      .map((item) => {
        const url = safeLinkUrl(item.url);
        return url && typeof item.label === "string" ? { label: item.label, url } : null;
      })
      .filter(Boolean);
    const cards = [
      ...officialLinks.map((item) => makeLinkCard(item)),
      ...extraLinks.map((item) => makeLinkCard(item, true))
    ];
    if (cards.length === 0) {
      const empty = document.createElement("div");
      empty.className = "page-empty";
      empty.textContent = "لا توجد روابط مضافة حالياً.";
      cards.push(empty);
    }
    linksGrid.replaceChildren(...cards);
  }

  toggleLinkForm.addEventListener("click", () => {
    linkEditor.hidden = !linkEditor.hidden;
    toggleLinkForm.setAttribute("aria-expanded", String(!linkEditor.hidden));
    if (!linkEditor.hidden) linkLabel.focus();
  });

  document.getElementById("cancelLinkForm").addEventListener("click", () => {
    linkForm.reset();
    linkEditor.hidden = true;
    toggleLinkForm.setAttribute("aria-expanded", "false");
    toggleLinkForm.focus();
  });

  linkForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const label = linkLabel.value.trim();
    const url = safeLinkUrl(linkUrl.value);
    if (!label || !url) {
      setLinksStatus("أدخل اسم الرابط وعنواناً يبدأ بـ https:// أو http://.", true);
      return;
    }

    const nextLinks = [
      ...extraLinks,
      { id: `${Date.now()}-${Math.random().toString(36).slice(2)}`, label, url }
    ];
    try {
      localStorage.setItem(linksStorageKey, JSON.stringify(nextLinks));
      extraLinks = nextLinks;
      renderLinks();
      linkForm.reset();
      linkEditor.hidden = true;
      toggleLinkForm.setAttribute("aria-expanded", "false");
      toggleLinkForm.focus();
      setLinksStatus("تمت إضافة الرابط وحفظه في هذا المتصفح.");
    } catch (error) {
      setLinksStatus(`تعذر حفظ الرابط: ${error.message}`, true);
    }
  });

  renderLinks();
})();
