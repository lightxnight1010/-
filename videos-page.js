(() => {
  const storageKey = "channel-site-videos";
  const categories = ["سلاسل", "تحديات", "ملخصات"];
  const form = document.getElementById("videoForm");
  const grid = document.getElementById("videosGrid");
  const status = document.getElementById("videoStatus");
  const empty = document.getElementById("emptyVideos");
  const search = document.getElementById("videoSearch");
  const filter = document.getElementById("categoryFilter");
  const fields = {
    id: document.getElementById("videoId"),
    title: document.getElementById("videoTitle"),
    url: document.getElementById("videoUrl"),
    category: document.getElementById("videoCategory"),
    duration: document.getElementById("videoDuration"),
    description: document.getElementById("videoDescription")
  };

  function safeUrl(value) {
    try {
      const url = new URL(String(value).trim());
      return ["https:", "http:"].includes(url.protocol) ? url.href : "";
    } catch {
      return "";
    }
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.classList.toggle("error", isError);
  }

  function loadVideos() {
    const defaults = window.CHANNEL_DATA.videos.map((video) => ({ ...video }));
    try {
      const stored = localStorage.getItem(storageKey);
      if (stored === null) return defaults;
      const parsed = JSON.parse(stored);
      if (!Array.isArray(parsed)) throw new Error("صيغة البيانات المحفوظة غير صالحة.");
      return parsed.map((video, index) => {
        const url = safeUrl(video?.url);
        if (!video || typeof video.title !== "string" || !video.title.trim() || !url) {
          throw new Error(`بيانات المقطع رقم ${index + 1} غير صالحة.`);
        }
        return {
          id: Number.isFinite(Number(video.id)) ? Number(video.id) : index + 1,
          title: video.title.trim(),
          url,
          category: categories.includes(video.category) ? video.category : categories[0],
          duration: typeof video.duration === "string" ? video.duration : "",
          desc: typeof video.desc === "string" ? video.desc : ""
        };
      });
    } catch (error) {
      setStatus(`تعذر تحميل المقاطع المحفوظة: ${error.message}`, true);
      return defaults;
    }
  }

  let videos = loadVideos();

  function saveVideos(nextVideos) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(nextVideos));
      videos = nextVideos;
      window.CHANNEL_DATA.videos = videos;
      setStatus("تم حفظ التغييرات في هذا المتصفح.");
      render();
      return true;
    } catch (error) {
      setStatus(`تعذر حفظ المقاطع: ${error.message}`, true);
      return false;
    }
  }

  function resetForm() {
    form.reset();
    fields.id.value = "";
    form.hidden = true;
  }

  function createVideoCard(video) {
    const card = document.createElement("article");
    card.className = "page-card video-card";
    const title = document.createElement("h2");
    title.textContent = video.title;
    const metadata = document.createElement("p");
    metadata.textContent = [video.category, video.duration].filter(Boolean).join(" · ");
    const description = document.createElement("p");
    description.textContent = video.desc || " ";
    const actions = document.createElement("div");
    actions.className = "page-actions";
    const watch = document.createElement("a");
    watch.className = "page-button";
    watch.href = safeUrl(video.url);
    watch.target = "_blank";
    watch.rel = "noopener noreferrer";
    watch.textContent = "مشاهدة المقطع";
    actions.appendChild(watch);

    const edit = document.createElement("button");
    edit.className = "page-button secondary";
    edit.type = "button";
    edit.textContent = "تعديل";
    edit.addEventListener("click", () => {
      fields.id.value = String(video.id);
      fields.title.value = video.title;
      fields.url.value = video.url;
      fields.category.value = video.category;
      fields.duration.value = video.duration;
      fields.description.value = video.desc;
      form.hidden = false;
      fields.title.focus();
    });

    const remove = document.createElement("button");
    remove.className = "page-button secondary";
    remove.type = "button";
    remove.textContent = "حذف";
    remove.addEventListener("click", () => {
      if (window.confirm(`هل تريد حذف «${video.title}»؟`)) {
        saveVideos(videos.filter((item) => item.id !== video.id));
      }
    });
    actions.append(edit, remove);
    card.append(title, metadata, description, actions);
    return card;
  }

  function render() {
    const query = search.value.trim().toLocaleLowerCase();
    const category = filter.value;
    const visibleVideos = videos.filter((video) => (
      (category === "all" || video.category === category)
      && `${video.title} ${video.desc}`.toLocaleLowerCase().includes(query)
    ));
    grid.replaceChildren(...visibleVideos.map(createVideoCard));
    empty.hidden = visibleVideos.length > 0;
  }

  document.getElementById("manageVideosBtn").addEventListener("click", () => {
    form.hidden = !form.hidden;
    if (!form.hidden) fields.title.focus();
  });
  document.getElementById("cancelVideoEdit").addEventListener("click", resetForm);
  search.addEventListener("input", render);
  filter.addEventListener("change", render);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const url = safeUrl(fields.url.value);
    const title = fields.title.value.trim();
    if (!title || !url) {
      setStatus("أدخل عنواناً ورابطاً صالحاً يبدأ بـ https:// أو http://.", true);
      return;
    }

    const video = {
      id: fields.id.value ? Number(fields.id.value) : Date.now(),
      title,
      url,
      category: categories.includes(fields.category.value) ? fields.category.value : categories[0],
      duration: fields.duration.value.trim(),
      desc: fields.description.value.trim()
    };
    const nextVideos = fields.id.value
      ? videos.map((item) => item.id === video.id ? video : item)
      : [video, ...videos];
    if (saveVideos(nextVideos)) resetForm();
  });

  render();
})();
