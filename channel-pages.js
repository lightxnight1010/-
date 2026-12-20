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
  for (const item of window.CHANNEL_DATA.links) {
    let url;
    try {
      url = new URL(item.url);
    } catch {
      continue;
    }
    if (!["http:", "https:"].includes(url.protocol)) continue;
    const link = document.createElement("a");
    link.className = "page-link-card";
    link.href = url.href;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    link.textContent = item.label;
    linksGrid.appendChild(link);
  }
  if (linksGrid.childElementCount === 0) {
    const empty = document.createElement("div");
    empty.className = "page-empty";
    empty.textContent = "لا توجد روابط مضافة حالياً.";
    linksGrid.appendChild(empty);
  }
})();
