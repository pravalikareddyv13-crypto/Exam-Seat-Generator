
const loginForm = document.getElementById("loginForm");

loginForm.addEventListener("submit", async function(event) {

    event.preventDefault();

    const username = document.getElementById("username").value;
    const password = document.getElementById("password").value;

    const errorMessage = document.getElementById("errorMessage");
    const loginBtn = document.getElementById("loginBtn");

    errorMessage.textContent = "";

    loginBtn.disabled = true;
    loginBtn.textContent = "Logging in...";

    try {
        const response = await fetch("/api/admin/login", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        const data = await response.json();

        if (response.ok) {
            window.location.href = "/admin";
        } else {
            errorMessage.textContent =
                data.error || "Invalid username or password";
        }

    } catch (error) {
        errorMessage.textContent =
            "Unable to connect to server. Please try again.";
    }

    loginBtn.disabled = false;
    loginBtn.textContent = "Login";

});
