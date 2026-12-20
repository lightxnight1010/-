(() => {
  const form = document.getElementById("chatForm");
  const input = document.getElementById("chatInput");
  const sendButton = document.getElementById("sendMessage");
  const messagesElement = document.getElementById("messages");
  const chatStatus = document.getElementById("chatStatus");
  const analysisStatus = document.getElementById("analysisStatus");
  let conversation = [];

  function setStatus(element, text, isError = false) {
    element.textContent = text;
    element.classList.toggle("error", isError);
  }

  function appendMessage(role, text, provider) {
    const article = document.createElement("article");
    article.className = `ai-message ${role}`;
    if (provider) {
      const heading = document.createElement("strong");
      heading.textContent = provider;
      article.appendChild(heading);
    }
    const paragraph = document.createElement("p");
    paragraph.textContent = text;
    article.appendChild(paragraph);
    messagesElement.appendChild(article);
    messagesElement.scrollTop = messagesElement.scrollHeight;
  }

  function getErrorMessage(error) {
    if (window.location.protocol === "file:") {
      return "شغّل الموقع عبر خادم الويب، ولا تفتح الملف مباشرة.";
    }
    if (error instanceof TypeError) {
      return "تعذر الاتصال بالخادم. تحقق من تشغيله وإعداد عنوان API.";
    }
    return error instanceof Error ? error.message : "تعذر إكمال الطلب.";
  }

  async function postJson(path, body) {
    const response = await window.siteApiFetch(path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body)
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) {
      throw new Error(result?.error || `أعاد الخادم استجابة غير متوقعة (${response.status}).`);
    }
    return result;
  }

  document.querySelectorAll(".prompt").forEach((button) => {
    button.addEventListener("click", () => {
      input.value = button.textContent.trim();
      input.focus();
    });
  });

  document.getElementById("clearChat").addEventListener("click", () => {
    conversation = [];
    messagesElement.replaceChildren();
    appendMessage("assistant", "تم مسح المحادثة. ما الذي تريد العمل عليه؟");
    setStatus(chatStatus, "");
    setStatus(analysisStatus, "");
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const content = input.value.trim();
    if (!content || sendButton.disabled) return;

    appendMessage("user", content);
    input.value = "";
    sendButton.disabled = true;
    sendButton.textContent = "جارٍ الإرسال...";
    setStatus(chatStatus, "جارٍ إرسال السؤال للمزودين المهيئين...");
    const requestMessages = [...conversation, { role: "user", content }].slice(-12);

    try {
      const result = await postJson("/api/chat", {
        messages: requestMessages,
        channel: window.CHANNEL_DATA
      });
      if (!Array.isArray(result?.responses) || result.responses.length === 0) {
        throw new Error(result?.error || "لم تُرجع خدمة المساعد نتائج صالحة.");
      }

      const successful = result.responses.filter((item) => (
        item && typeof item.reply === "string" && item.reply.trim()
      ));
      result.responses.forEach((item) => {
        if (item && typeof item.reply === "string" && item.reply.trim()) {
          appendMessage("assistant", item.reply, item.provider || "المساعد");
        } else if (item?.error) {
          appendMessage("assistant", item.error, item.provider || "تعذر الاتصال بالمزود");
        }
      });

      if (successful.length > 0) {
        const combined = successful.map((item) => `${item.provider}: ${item.reply}`).join("\n\n");
        conversation = [...requestMessages, { role: "assistant", content: combined }].slice(-12);
        setStatus(chatStatus, `وصلت ${successful.length} إجابة من المزودين.`);
      } else {
        setStatus(chatStatus, result.error || "لم يتمكن أي مزود من الإجابة.", true);
      }
    } catch (error) {
      const message = getErrorMessage(error);
      appendMessage("assistant", `تعذّر الحصول على رد: ${message}`);
      setStatus(chatStatus, message, true);
    } finally {
      sendButton.disabled = false;
      sendButton.textContent = "إرسال";
      input.focus();
    }
  });

  document.getElementById("analyzeChannel").addEventListener("click", async (event) => {
    const button = event.currentTarget;
    button.disabled = true;
    setStatus(analysisStatus, "جارٍ تحليل البيانات العامة للقناة...");
    try {
      const result = await postJson("/api/analyze-channel", {
        channelUrl: window.CHANNEL_DATA.channelUrl
      });
      if (typeof result?.reply !== "string" || !result.reply.trim()) {
        throw new Error("لم تُرجع خدمة التحليل نتيجة صالحة.");
      }
      appendMessage("assistant", result.reply, "تحليل القناة");
      setStatus(
        analysisStatus,
        `اكتمل التحليل${result.channelName ? ` لقناة ${result.channelName}` : ""}.`
      );
    } catch (error) {
      const message = getErrorMessage(error);
      setStatus(analysisStatus, message, true);
      appendMessage("assistant", `تعذّر تحليل بيانات القناة: ${message}`);
    } finally {
      button.disabled = false;
    }
  });
})();
