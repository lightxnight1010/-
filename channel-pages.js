(() => {
  const channelName = document.getElementById("channelName");
  if (channelName) channelName.textContent = window.CHANNEL_DATA.name;

  const scheduleGrid = document.getElementById("scheduleGrid");
  if (scheduleGrid) {
    if (window.CHANNEL_DATA.schedule.length === 0) {
      const empty = document.createElement("div");
      empty.className = "page-empty";
      empty.textContent = "لم يُضف جدول نشر بعد. ستظهر المواعيد هنا عند تحديدها.";
      scheduleGrid.appendChild(empty);
    } else {
      window.CHANNEL_DATA.schedule.forEach((item) => {
        const card = document.createElement("article");
        card.className = "page-card";
        const day = document.createElement("h2");
        day.textContent = item.day;
        const detail = document.createElement("p");
        detail.className = "muted";
        detail.textContent = item.detail;
        card.append(day, detail);
        scheduleGrid.appendChild(card);
      });
    }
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
