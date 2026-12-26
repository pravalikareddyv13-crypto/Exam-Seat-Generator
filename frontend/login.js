
const loginForm = document.getElementById("loginForm");
const loginError = document.getElementById("loginError");
const passwordInput = document.getElementById("password");
const togglePassword = document.getElementById("togglePassword");

togglePassword.addEventListener("click", () => {
    const showing = passwordInput.type === "text";

    passwordInput.type = showing ? "password" : "text";
    togglePassword.textContent = showing ? "SHOW" : "HIDE";
});

loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    loginError.textContent = "";

    const button = loginForm.querySelector("button[type='submit']");
    const buttonText = button.querySelector("span");

    button.disabled = true;
    buttonText.textContent = "Signing in...";

    try {
        const response = await fetch("/api/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: document.getElementById("username").value.trim(),
                password: passwordInput.value
            })
        });

        const data = await response.json().catch(() => ({}));

        if (!response.ok || data.success === false) {
            throw new Error(
                data.message || data.error || "Incorrect username or password."
            );
        }

        window.location.replace("/admin");

    } catch (error) {
        loginError.textContent =
            error instanceof TypeError
                ? "Unable to connect. Please check whether the server is running."
                : error.message;

    } finally {
        button.disabled = false;
        buttonText.textContent = "Sign in to dashboard";
    }
});
