(() => {
  const pages = [
    ["الرئيسية", "index.html", "الرئيسية"],
    ["المقاطع", "videos.html", "المقاطع"],
    ["المحلل", "youtube-analyzer.html", "محلل القناة"],
    ["المساعد", "ai-assistant.html", "مساعد تطوير القناة"],
    ["الصوت والنص", "voice-text-converter.html", "محوّل الصوت والنص"],
    ["الجدول", "schedule.html", "مواعيد النشر"],
    ["الروابط", "channel-links.html", "روابط القناة"],
    ["فيديو طويل", "long-video-studio.html", "استوديو الفيديو الطويل"],
    ["المحرر", "capcut-editor.html", "محرر الفيديو"],
    ["المعالجة", "video-studio.html", "استوديو معالجة الفيديو"]
  ];

  const currentPage = window.location.pathname.split("/").pop() || "index.html";
  const menu = document.createElement("div");
  menu.className = "site-navigation";
  const nav = document.createElement("nav");
  nav.setAttribute("aria-label", "صفحات الموقع");
  for (const [label, href, fullLabel] of pages) {
    const link = document.createElement("a");
    link.href = href;
    link.textContent = label;
    link.title = fullLabel;
    link.setAttribute("aria-label", fullLabel);
    if (href === currentPage) link.setAttribute("aria-current", "page");
    nav.appendChild(link);
  }
  menu.appendChild(nav);
  document.body.classList.add("site-navigation-enabled");
  document.body.prepend(menu);
})();
