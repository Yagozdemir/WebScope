import { UserRound, LogOut, X, KeyRound, Trash2, ShieldCheck } from "lucide";

const channel =
  typeof BroadcastChannel === "function"
    ? new BroadcastChannel("webscope-identity")
    : null;
const fetchIdentity = async () => {
  const response = await fetch("/api/session", { cache: "no-store" });
  if (!response.ok) throw Error("service");
  return response.json();
};
export const identity = await fetchIdentity().catch(() => ({
  required: true,
  offline: true,
}));
export const sessionHeaders = () => ({
  "X-WebScope-Session": identity.tag ?? "guest",
});
export function resetIdentity() {
  document.querySelector("main")?.replaceChildren();
  document.querySelector("dialog")?.close();
  location.reload();
}
if (channel) channel.onmessage = () => resetIdentity();
if (identity.expires)
  setTimeout(
    async () => {
      const current = await fetchIdentity().catch(() => null);
      if (!current || current.tag !== identity.tag) resetIdentity();
    },
    Math.min(
      7 * 86400000 + 1000,
      Math.max(1000, identity.expires - Date.now() + 1000),
    ),
  );
window.addEventListener("pageshow", (event) => {
  if (event.persisted) resetIdentity();
});
document.addEventListener("visibilitychange", async () => {
  if (document.hidden || identity.offline) return;
  const actual = await fetchIdentity().catch(() => null);
  if (actual && actual.tag !== identity.tag) resetIdentity();
});
export async function accountRequest(path, input) {
  const response = await fetch("/api/" + path, {
    method: input ? "POST" : "GET",
    cache: "no-store",
    headers: { ...sessionHeaders(), "Content-Type": "application/json" },
    body: input ? JSON.stringify(input) : undefined,
  });
  const data = await response.json();
  if (data.error === "session") resetIdentity();
  if (!response.ok) throw Error(data.error);
  return data;
}

export function accountUI({ el, t, icon, button }) {
  const dialog = el("dialog", "auth");
  dialog.setAttribute("aria-labelledby", "auth-title");
  document.body.append(dialog);
  let pending = false;
  dialog.addEventListener("cancel", (e) => {
    if (pending) e.preventDefault();
  });
  dialog.addEventListener("close", () => dialog.replaceChildren());
  const labels = () => ({
    login: t("Giriş yap", "Sign in"),
    register: t("Hesap oluştur", "Create account"),
    account: t("Hesabım", "My account"),
    password: t("Parolayı değiştir", "Change password"),
    logout: t("Çıkış yap", "Sign out"),
    delete: t("Hesabı sil", "Delete account"),
  });
  function open(view = identity.name ? "account" : "login") {
    if (identity.offline) {
      resetIdentity();
      return;
    }
    if (pending) return;
    const title = el("h2", "", labels()[view]);
    title.id = "auth-title";
    const close = button(
      t("Kapat", "Close"),
      X,
      () => {
        if (!pending) dialog.close();
      },
      "",
      true,
    );
    dialog.replaceChildren(
      el("div", "head", el("div", "line", icon(ShieldCheck, 23), title), close),
    );
    const status = el("p", "auth-error");
    status.setAttribute("role", "alert");
    async function submit(action, values) {
      if (pending) return;
      pending = true;
      status.textContent = t("İşleniyor…", "Working…");
      for (const control of dialog.querySelectorAll("button"))
        control.disabled = true;
      try {
        await accountRequest("auth/" + action, values);
        channel?.postMessage("changed");
        resetIdentity();
      } catch (e) {
        status.textContent =
          {
            credentials: t(
              "Kullanıcı adı veya parola hatalı.",
              "Incorrect username or password.",
            ),
            unavailable: t(
              "Bu ad kullanılamıyor. Başka bir ad seç.",
              "Username unavailable. Choose a different one.",
            ),
            username: t(
              "3–32 karakter kullan. A–Z, a–z, 0–9, _ ve - kabul edilir.",
              "Use 3–32 characters from A–Z, a–z, 0–9, _ and -.",
            ),
            password: t(
              "Parolan 12–128 karakter olmalı.",
              "Use 12–128 characters for your password.",
            ),
            busy: t(
              "Çok fazla deneme yapıldı. Lütfen daha sonra tekrar dene.",
              "Too many attempts. Try again later.",
            ),
          }[e.message] ||
          t("İşlem tamamlanamadı. Yeniden dene.", "Request failed. Try again.");
      } finally {
        pending = false;
        for (const control of dialog.querySelectorAll("button"))
          control.disabled = false;
      }
    }
    if (view === "account") {
      dialog.append(
        el("strong", "account-name", identity.name),
        el(
          "p",
          "muted",
          t(
            "Son 20 analizin bu hesapta saklanır.",
            "Your last 20 analyses are saved to this account.",
          ),
        ),
        button(labels().password, KeyRound, () => open("password")),
        button(labels().logout, LogOut, () => submit("logout", {}), "soft"),
        button(labels().delete, Trash2, () => open("delete"), "danger"),
        status,
      );
    } else {
      const auth = ["login", "register"].includes(view);
      const form = el("form", "auth-form");
      const field = (name, label, type, autocomplete) => {
        const input = el("input");
        input.type = type;
        input.name = name;
        input.id = "auth-" + name;
        input.required = true;
        input.autocomplete = autocomplete;
        input.spellcheck = false;
        input.maxLength = type === "text" ? 32 : 128;
        form.append(el("label", "", label, input));
        return input;
      };
      if (auth) {
        dialog.append(
          el(
            "p",
            "muted",
            t(
              "Analizlerini hesabında sakla ve farklı cihazlardan eriş.",
              "Save your reports and access them across devices.",
            ),
          ),
        );
        field("name", t("Kullanıcı adı", "Username"), "text", "username");
        if (view === "register")
          form.append(
            el(
              "small",
              "",
              t(
                "3–32 karakter · A–Z, a–z, 0–9, _ ve -",
                "3–32 characters · A–Z, a–z, 0–9, _ and -",
              ),
            ),
          );
      } else if (view === "delete") {
        dialog.append(
          el(
            "p",
            "muted",
            t(
              "Hesabın, tüm raporların ve oturumların kalıcı olarak silinir. Onaylamak için parolanı gir.",
              "Your account, reports and sessions will be permanently deleted. Enter your password to confirm.",
            ),
          ),
        );
      } else
        dialog.append(
          el(
            "p",
            "muted",
            t(
              "Parolanı değiştirdiğinde diğer oturumlar kapanır.",
              "Changing your password signs you out on other devices.",
            ),
          ),
        );
      field(
        "password",
        auth ? t("Parola", "Password") : t("Mevcut parola", "Current password"),
        "password",
        view === "register" ? "new-password" : "current-password",
      );
      if (view === "password")
        field(
          "next",
          t("Yeni parola", "New password"),
          "password",
          "new-password",
        );
      if (view === "register" || view === "password")
        form.append(
          el(
            "small",
            "",
            t(
              "12–128 karakter. Parola kurtarma hizmeti yok.",
              "12–128 characters. Password recovery is unavailable.",
            ),
          ),
        );
      const send = el(
        "button",
        view === "delete" ? "danger" : "primary",
        labels()[view],
      );
      send.type = "submit";
      form.append(status, send);
      form.onsubmit = (e) => {
        e.preventDefault();
        submit(view, Object.fromEntries(new FormData(form)));
      };
      const target = auth
        ? view === "login"
          ? "register"
          : "login"
        : "account";
      dialog.append(
        form,
        button(
          auth ? labels()[target] : t("Geri", "Back"),
          null,
          () => open(target),
          "inline",
        ),
      );
    }
    if (!dialog.open) dialog.showModal();
    dialog.querySelector("input,button.soft")?.focus();
  }
  function control() {
    const name = identity.offline
      ? t("Yenile", "Reload")
      : identity.name || labels().login;
    const b = button("", UserRound, () => open(), "account-trigger");
    b.append(el("span", "", name));
    b.id = "account";
    b.title = name;
    b.setAttribute("aria-label", name);
    b.setAttribute("aria-haspopup", "dialog");
    return b;
  }
  return {
    control,
    open,
    requiresLogin() {
      if (identity.required && !identity.name) {
        open();
        return true;
      }
      return false;
    },
  };
}
