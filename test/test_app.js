const API_BASE = "http://127.0.0.1:8000";

const fileInput = document.getElementById("fileInput");
const uploadBtn = document.getElementById("uploadBtn");
const clearBtn = document.getElementById("clearBtn");
const keyInput = document.getElementById("keyInput");
const viewBtn = document.getElementById("viewBtn");
const logBox = document.getElementById("logBox");
const previewBox = document.getElementById("previewBox");
const previewImage = document.getElementById("previewImage");

function log(message) {
  const time = new Date().toISOString().split("T")[1].replace("Z", "");
  logBox.textContent += `[${time}] ${message}\n`;
  logBox.scrollTop = logBox.scrollHeight;
}

async function fetchJson(path, options = {}) {
  const res = await fetch(API_BASE + path, {
    headers: {
      "Content-Type": "application/json",
      ...(options.headers || {}),
    },
    ...options,
  });
  const text = await res.text();
  let data = null;
  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = text;
  }
  if (!res.ok) {
    log(`❌ 请求失败 ${res.status}: ${text}`);
    throw new Error(text || `HTTP ${res.status}`);
  }
  return data;
}

uploadBtn.addEventListener("click", async () => {
  const file = fileInput.files?.[0];
  if (!file) {
    alert("请先选择一张图片");
    return;
  }
  log(`选择文件：${file.name} (${file.type || "unknown"}) 大小 ${file.size} bytes`);

  let uploadInfo;
  try {
    log("请求 /images/upload-url ...");
    uploadInfo = await fetchJson("/images/upload-url", {
      method: "POST",
      body: JSON.stringify({
        filename: file.name,
        content_type: file.type || undefined,
      }),
    });
    log(`获取上传 URL 成功：object_key=${uploadInfo.object_key}`);
  } catch (error) {
    log(`❌ 获取上传 URL 失败：${error}`);
    return;
  }

  try {
    log("开始上传到 OSS ...");
    const res = await fetch(uploadInfo.upload_url, {
      method: uploadInfo.method || "PUT",
      headers: {
        "Content-Type": file.type || "application/octet-stream",
      },
      body: file,
    });
    log(`上传响应状态：${res.status}`);
    if (!res.ok) {
      const text = await res.text();
      log(`❌ 上传失败，响应体：${text}`);
      alert("上传失败，请查看日志和 OSS CORS 设置。");
      return;
    }
  } catch (error) {
    log(`❌ 上传请求异常：${error}`);
    alert("上传异常，请查看日志。");
    return;
  }

  keyInput.value = uploadInfo.object_key;
  log(`✅ 上传成功，image_key = ${uploadInfo.object_key}`);
  alert("上传成功，可以点击『获取查看 URL 并预览』测试访问。");
});

viewBtn.addEventListener("click", async () => {
  const key = keyInput.value.trim();
  if (!key) {
    alert("请先填入 image_key");
    return;
  }
  let data;
  try {
    log(`请求 /images/view-url?key=${encodeURIComponent(key)} ...`);
    data = await fetchJson(`/images/view-url?key=${encodeURIComponent(key)}`);
    log(`获取查看 URL 成功，有效期 ${data.expires_in} 秒`);
  } catch (error) {
    log(`❌ 获取查看 URL 失败：${error}`);
    return;
  }

  previewImage.src = data.url;
  previewBox.style.display = "block";
});

clearBtn.addEventListener("click", () => {
  logBox.textContent = "";
  previewBox.style.display = "none";
  previewImage.src = "";
});

