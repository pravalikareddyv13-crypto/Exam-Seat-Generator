const $ = (id) => document.getElementById(id);

let students = [];
let seatingData = { seating: [], unassigned: [] };
let selectedSeat = null;


// ---------------- API CONNECTION ----------------

async function api(url, options = {}) {
    const response = await fetch(url, {
        ...options,
        headers: {
            "Content-Type": "application/json",
            ...(options.headers || {})
        }
    });

    const data = await response.json().catch(() => ({}));

    if (response.status === 401) {
        window.location.replace("/admin");
        throw new Error("Please sign in again.");
    }

    if (!response.ok || data.success === false) {
        throw new Error(
            data.message || data.error || "Something went wrong."
        );
    }

    return data;
}


// ---------------- NOTIFICATIONS ----------------

function notify(message, isError = false) {
    const toast = $("toast");
    if (!toast) return;

    toast.textContent = message;
    toast.className = isError
        ? "toast show error"
        : "toast show";

    clearTimeout(notify.timer);

    notify.timer = setTimeout(() => {
        toast.className = "toast";
    }, 3000);
}


// ---------------- SAFE TEXT ----------------

function escapeHtml(value) {
    return String(value ?? "").replace(/[&<>"']/g, ch => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    }[ch]));
}

function getRoll(student) {
    return student?.Roll_Number ??
        student?.roll_number ??
        student?.roll ??
        student?.rollNumber ??
        "";
}

function getSubject(student) {
    return student?.Subject ??
        student?.subject ??
        "";
}

function roomName(room) {
    return room.room ?? room.name ?? "Classroom";
}

function getRooms() {
    return Array.isArray(seatingData.seating)
        ? seatingData.seating
        : (seatingData.rooms || []);
}

function getUnassigned() {
    return Array.isArray(seatingData.unassigned)
        ? seatingData.unassigned
        : [];
}


// ---------------- ACTIVITY HISTORY ----------------

function getActivities() {
    try {
        return JSON.parse(
            localStorage.getItem("seatwiseActivities") || "[]"
        );
    } catch {
        return [];
    }
}

function addActivity(message, icon = "✦") {
    const activities = getActivities();

    activities.unshift({
        message,
        icon,
        time: new Date().toLocaleString()
    });

    localStorage.setItem(
        "seatwiseActivities",
        JSON.stringify(activities.slice(0, 40))
    );

    renderActivities();
}

function renderActivities() {
    const list = $("activityList");
    const activities = getActivities();

    if (!activities.length) {
        list.innerHTML = `
            <div class="empty-cell">No recent activity.</div>
        `;
        return;
    }

    list.innerHTML = activities.map(item => `
        <div class="activity-item">
            <div class="activity-icon">
                ${escapeHtml(item.icon)}
            </div>
            <div class="activity-text">
                <strong>${escapeHtml(item.message)}</strong>
                <small>${escapeHtml(item.time)}</small>
            </div>
        </div>
    `).join("");
}


// ---------------- ANIMATED STATISTICS ----------------

function animateNumber(element, target) {
    if (!element) return;

    const end = Number(target) || 0;
    const start = Number(element.dataset.value || 0);

    element.dataset.value = end;

    if (start === end) {
        element.textContent = end;
        return;
    }

    const duration = 650;
    const startTime = performance.now();

    function update(now) {
        const progress = Math.min(
            (now - startTime) / duration,
            1
        );

        const eased = 1 - Math.pow(1 - progress, 3);

        element.textContent = Math.round(
            start + (end - start) * eased
        );

        if (progress < 1) {
            requestAnimationFrame(update);
        }
    }

    requestAnimationFrame(update);
}


// ---------------- LOAD STUDENTS ----------------

async function loadStudents() {
    const data = await api("/api/admin/students");

    students = Array.isArray(data)
        ? data
        : (data.students || []);

    renderStudents();
    renderStudentOptions();
    renderSubjectFilter();

    animateNumber($("totalStudents"), students.length);
}


// ---------------- SUBJECT FILTER ----------------

function renderSubjectFilter() {
    const filter = $("subjectFilter");
    const previous = filter.value;

    const subjects = [
        ...new Set(students.map(getSubject).filter(Boolean))
    ].sort();

    filter.innerHTML =
        '<option value="">All subjects</option>' +
        subjects.map(subject => `
            <option value="${escapeHtml(subject)}">
                ${escapeHtml(subject)}
            </option>
        `).join("");

    filter.value = subjects.includes(previous) ? previous : "";
}


// ---------------- DISPLAY STUDENTS ----------------

function renderStudents() {
    const body = $("studentTable");

    const search = $("studentSearch").value
        .trim()
        .toLowerCase();

    const subject = $("subjectFilter").value;

    const filtered = students.filter(student => {
        const matchesSearch = String(getRoll(student))
            .toLowerCase()
            .includes(search);

        const matchesSubject =
            !subject || getSubject(student) === subject;

        return matchesSearch && matchesSubject;
    });

    $("studentCountLabel").textContent =
        `${filtered.length} of ${students.length} students`;

    if (!filtered.length) {
        body.innerHTML = `
            <tr>
                <td colspan="3" class="empty-cell">
                    No matching students found.
                </td>
            </tr>
        `;
        return;
    }

    body.innerHTML = filtered.map(student => {
        const roll = getRoll(student);

        return `
            <tr>
                <td><b>${escapeHtml(roll)}</b></td>
                <td>${escapeHtml(getSubject(student))}</td>
                <td>
                    <button type="button"
                        class="action-button"
                        data-edit="${escapeHtml(roll)}">
                        Edit
                    </button>

                    <button type="button"
                        class="action-button delete"
                        data-delete="${escapeHtml(roll)}">
                        Delete
                    </button>
                </td>
            </tr>
        `;
    }).join("");

    body.querySelectorAll("[data-edit]").forEach(button => {
        button.addEventListener("click", () => {
            editStudent(button.dataset.edit);
        });
    });

    body.querySelectorAll("[data-delete]").forEach(button => {
        button.addEventListener("click", () => {
            deleteStudent(button.dataset.delete);
        });
    });
}


// ---------------- STUDENT DROPDOWN ----------------

function renderStudentOptions() {
    const select = $("moveRoll");
    const previous = select.value;

    select.innerHTML =
        '<option value="">Select student</option>' +

        students.map(student => `
            <option value="${escapeHtml(getRoll(student))}">
                ${escapeHtml(getRoll(student))}
                — ${escapeHtml(getSubject(student))}
            </option>
        `).join("");

    if (students.some(s => String(getRoll(s)) === previous)) {
        select.value = previous;
    }
}


// ---------------- ROOM DROPDOWN ----------------

function renderRoomOptions() {
    const select = $("moveRoom");
    const previous = select.value;

    select.innerHTML =
        '<option value="">Select classroom</option>' +

        getRooms().map(room => `
            <option value="${escapeHtml(roomName(room))}">
                ${escapeHtml(roomName(room))}
            </option>
        `).join("");

    if (getRooms().some(r => roomName(r) === previous)) {
        select.value = previous;
    }
}


// ---------------- EDIT STUDENT ----------------

function editStudent(roll) {
    const student = students.find(
        item => String(getRoll(item)) === String(roll)
    );

    if (!student) return;

    $("oldRoll").value = roll;
    $("rollNumber").value = roll;
    $("subject").value = getSubject(student);

    $("saveStudentBtn").textContent = "Save changes";
    $("cancelEditBtn").classList.remove("hidden");

    $("students").scrollIntoView({ behavior: "smooth" });
    $("rollNumber").focus();
}


// ---------------- RESET STUDENT FORM ----------------

function resetStudentForm() {
    $("studentForm").reset();

    $("oldRoll").value = "";

    $("saveStudentBtn").textContent = "＋ Add student";
    $("cancelEditBtn").classList.add("hidden");
}


// ---------------- ADD OR UPDATE STUDENT ----------------

async function saveStudent(event) {
    event.preventDefault();

    const oldRoll = $("oldRoll").value;

    const payload = {
        Roll_Number: $("rollNumber").value.trim(),
        Subject: $("subject").value.trim()
    };

    if (!payload.Roll_Number || !payload.Subject) {
        notify("Please enter roll number and subject.", true);
        return;
    }

    const button = $("saveStudentBtn");
    button.disabled = true;

    try {
        if (oldRoll) {
            await api(
                `/api/admin/students/${encodeURIComponent(oldRoll)}`,
                {
                    method: "PUT",
                    body: JSON.stringify(payload)
                }
            );

            addActivity(`Updated student ${payload.Roll_Number}`, "✎");
            notify("Student updated successfully.");

        } else {
            await api("/api/admin/students", {
                method: "POST",
                body: JSON.stringify(payload)
            });

            addActivity(`Added student ${payload.Roll_Number}`, "＋");
            notify("Student added successfully.");
        }

        resetStudentForm();
        await refreshAll();

    } catch (error) {
        notify(error.message, true);

    } finally {
        button.disabled = false;
    }
}


// ---------------- DELETE STUDENT ----------------

async function deleteStudent(roll) {
    if (!confirm(`Are you sure you want to delete student ${roll}?`)) {
        return;
    }

    try {
        await api(
            `/api/admin/students/${encodeURIComponent(roll)}`,
            { method: "DELETE" }
        );

        addActivity(`Deleted student ${roll}`, "−");

        notify("Student deleted successfully.");

        if ($("oldRoll").value === String(roll)) {
            resetStudentForm();
        }

        await refreshAll();

    } catch (error) {
        notify(error.message, true);
    }
}


// ---------------- NORMALIZE SEATS ----------------

function normalizeSeat(seat) {
    if (!seat) return null;

    if (typeof seat === "string" || typeof seat === "number") {
        return {
            Roll_Number: String(seat),
            Subject: ""
        };
    }

    return seat;
}


// ---------------- LOAD SEATING ----------------

async function loadSeating() {
    const data = await api("/api/admin/seating");

    seatingData = Array.isArray(data)
        ? {
            seating: data,
            unassigned: []
        }
        : {
            seating: data.seating || data.rooms || [],
            unassigned: data.unassigned || []
        };

    renderRoomOptions();
    renderSeating();
}


// ---------------- SELECT DESTINATION SEAT ----------------

function selectSeat(room, bench, seat) {
    selectedSeat = { room, bench, seat };

    $("moveRoom").value = room;
    $("moveBench").value = bench;
    $("moveSeat").value = seat;

    renderSeating();

    notify(
        `${room} selected — Bench ${bench}, Seat ${seat}. Now choose a student.`
    );

    $("moveRoll").focus();
}


// ---------------- DISPLAY SEATING PLAN ----------------

function renderSeating() {
    const rooms = getRooms();
    const layout = $("seatingLayout");

    if (!rooms.length) {
        layout.innerHTML = `
            <div class="empty-cell">
                No seating plan available. Generate a seating plan.
            </div>
        `;

        $("seatingTable").innerHTML = `
            <tr>
                <td colspan="5" class="empty-cell">
                    No assigned students yet.
                </td>
            </tr>
        `;

        $("unassignedList").textContent =
            "No seating data available.";

        updateStatistics(0, 0, 0);
        return;
    }

    let totalSeats = 0;
    let assignments = [];

    layout.innerHTML = rooms.map(room => {
        const seats = Array.isArray(room.seats)
            ? room.seats
            : [];

        const perBench = Number(
            room.seats_per_bench ||
            room.seatsPerBench ||
            2
        );

        const benches = Number(
            room.benches ||
            Math.ceil(seats.length / perBench)
        );

        totalSeats += benches * perBench;

        let rows = "";

        for (let bench = 0; bench < benches; bench++) {
            rows += `
                <div class="bench-row">
                    <span class="bench-label">
                        BENCH ${bench + 1}
                    </span>

                    <div class="bench-seats">
            `;

            for (let seatIndex = 0; seatIndex < perBench; seatIndex++) {
                const index = bench * perBench + seatIndex;
                const seat = normalizeSeat(seats[index]);

                const roll = seat ? getRoll(seat) : "";
                const subject = seat ? getSubject(seat) : "";

                const isSelected =
                    selectedSeat &&
                    selectedSeat.room === roomName(room) &&
                    selectedSeat.bench === bench + 1 &&
                    selectedSeat.seat === seatIndex + 1;

                if (seat) {
                    assignments.push({
                        roll,
                        subject,
                        room: roomName(room),
                        bench: bench + 1,
                        seat: seatIndex + 1
                    });
                }

                rows += `
                    <button type="button"
                        class="seat ${seat ? "filled" : "empty"} ${isSelected ? "selected-seat" : ""}"
                        data-room="${escapeHtml(roomName(room))}"
                        data-bench="${bench + 1}"
                        data-seat="${seatIndex + 1}"
                        title="${seat ? "Occupied by " + escapeHtml(roll) : "Vacant seat"}">

                        ${seat
                            ? `
                                <span>${escapeHtml(roll)}</span>
                                <small>${escapeHtml(subject)}</small>
                              `
                            : "VACANT"
                        }
                    </button>
                `;
            }

            rows += `
                    </div>
                </div>
            `;
        }

        return `
            <article class="room-card">
                <h3>${escapeHtml(roomName(room))}</h3>

                <div class="room-meta">
                    ${benches} benches · ${perBench} seats per bench
                </div>

                <div class="bench-grid">
                    ${rows}
                </div>
            </article>
        `;
    }).join("");


    // SEAT CLICK EVENTS

    layout.querySelectorAll(".seat").forEach(button => {
        button.addEventListener("click", () => {
            selectSeat(
                button.dataset.room,
                Number(button.dataset.bench),
                Number(button.dataset.seat)
            );
        });
    });


    // STATISTICS

    const unassigned = getUnassigned();

    updateStatistics(
        assignments.length,
        Math.max(0, totalSeats - assignments.length),
        rooms.length
    );


    // UNASSIGNED STUDENTS

    $("unassignedList").innerHTML = unassigned.length
        ? unassigned.map(item => {
            const roll = typeof item === "object"
                ? getRoll(item)
                : item;

            return `
                <span class="student-chip">
                    ${escapeHtml(roll)}
                </span>
            `;
        }).join("")
        : "Everyone is assigned ✓";


    // ASSIGNMENT TABLE

    $("seatingTable").innerHTML = assignments.length
        ? assignments.map(item => `
            <tr>
                <td><b>${escapeHtml(item.roll)}</b></td>
                <td>${escapeHtml(item.subject)}</td>
                <td>${escapeHtml(item.room)}</td>
                <td>${item.bench}</td>
                <td>${item.seat}</td>
            </tr>
        `).join("")
        : `
            <tr>
                <td colspan="5" class="empty-cell">
                    No assigned students yet.
                </td>
            </tr>
        `;
}


// ---------------- STATISTICS AND ANALYTICS ----------------

function updateStatistics(assigned, vacant, roomCount) {
    animateNumber($("assignedStudents"), assigned);
    animateNumber($("availableSeats"), vacant);
    animateNumber($("classroomCount"), roomCount);

    const total = students.length;
    const unassigned = getUnassigned().length;

    const assignedPercent = total
        ? Math.round((assigned / total) * 100)
        : 0;

    const unassignedPercent = total
        ? Math.round((unassigned / total) * 100)
        : 0;

    const totalSeats = assigned + vacant;

    const occupancy = totalSeats
        ? Math.round((assigned / totalSeats) * 100)
        : 0;

    $("occupancyPercent").textContent = `${occupancy}%`;

    const degrees = occupancy * 3.6;

    $("occupancyDonut").style.background =
        `conic-gradient(var(--purple) 0deg ${degrees}deg, var(--panel-2) ${degrees}deg 360deg)`;

    $("analyticsAssigned").textContent = assigned;
    $("analyticsVacant").textContent = vacant;

    $("assignedPercentText").textContent =
        `${assignedPercent}%`;

    $("unassignedPercentText").textContent =
        `${unassignedPercent}%`;

    $("assignedProgress").style.width =
        `${Math.min(100, assignedPercent)}%`;

    $("unassignedProgress").style.width =
        `${Math.min(100, unassignedPercent)}%`;

    $("analyticsTotal").textContent = total;
    $("analyticsRooms").textContent = roomCount;

    renderRoomAnalytics();
}


// ---------------- ROOM ANALYTICS ----------------

function renderRoomAnalytics() {
    const container = $("roomAnalytics");

    container.innerHTML = getRooms().map(room => {
        const seats = room.seats || [];

        const capacity =
            Number(room.benches || 0) *
            Number(room.seats_per_bench || room.seatsPerBench || 2);

        const assigned = seats.filter(Boolean).length;

        const percent = capacity
            ? Math.round((assigned / capacity) * 100)
            : 0;

        return `
            <div class="room-analytics-item">
                <div class="room-analytics-label">
                    <strong>${escapeHtml(roomName(room))}</strong>
                    <span>${assigned} / ${capacity} seats · ${percent}%</span>
                </div>

                <div class="progress-track">
                    <div class="progress-fill cyan-fill"
                        style="width:${percent}%">
                    </div>
                </div>
            </div>
        `;
    }).join("");
}


// ---------------- REFRESH EVERYTHING ----------------

async function refreshAll() {
    await Promise.all([
        loadStudents(),
        loadSeating()
    ]);
}


// ---------------- GENERATE SEATING ----------------

async function generateSeating() {
    const button = $("generateBtn");

    button.disabled = true;
    button.textContent = "Generating...";

    try {
        await api("/api/admin/generate", {
            method: "POST"
        });

        selectedSeat = null;

        await refreshAll();

        addActivity("Generated a new seating arrangement", "✦");

        notify("New seating plan generated successfully!");

    } catch (error) {
        notify(error.message, true);

    } finally {
        button.disabled = false;
        button.textContent = "✦ Generate seating";
    }
}


// ---------------- MANUAL SEAT CHANGE ----------------

async function moveStudent(event) {
    event.preventDefault();

    const payload = {
        roll: $("moveRoll").value,
        room: $("moveRoom").value.trim(),
        bench: Number($("moveBench").value),
        seat: Number($("moveSeat").value)
    };

    if (
        !payload.roll ||
        !payload.room ||
        !payload.bench ||
        !payload.seat
    ) {
        notify("Please complete all seating details.", true);
        return;
    }

    try {
        await api("/api/admin/move", {
            method: "POST",
            body: JSON.stringify(payload)
        });

        addActivity(
            `Moved student ${payload.roll} to ${payload.room}, Bench ${payload.bench}, Seat ${payload.seat}`,
            "⇄"
        );

        selectedSeat = null;

        $("moveForm").reset();

        await refreshAll();

        notify("Seating position updated successfully!");

    } catch (error) {
        notify(error.message, true);
    }
}


// ---------------- DARK / LIGHT MODE ----------------

function initTheme() {
    const savedTheme = localStorage.getItem("seatwiseTheme");

    if (savedTheme !== "dark") {
        document.body.classList.add("light-mode");
    }

    updateThemeButton();
}

function updateThemeButton() {
    $("themeToggle").textContent =
        document.body.classList.contains("light-mode")
            ? "☾"
            : "☀";
}

$("themeToggle").addEventListener("click", () => {
    document.body.classList.toggle("light-mode");

    const theme = document.body.classList.contains("light-mode")
        ? "light"
        : "dark";

    localStorage.setItem("seatwiseTheme", theme);

    updateThemeButton();
});


// ---------------- DATE AND TIME ----------------

function updateDate() {
    $("currentDate").textContent =
        new Date().toLocaleDateString("en-IN", {
            weekday: "short",
            day: "numeric",
            month: "short",
            year: "numeric"
        });
}


// ---------------- LOGOUT ----------------

async function logout() {
    try {
        await api("/api/admin/logout", {
            method: "POST"
        });
    } catch (error) {
        // Redirect even if the session has already expired.
    }

    window.location.replace("/admin");
}


// ---------------- LOGIN CHECK ----------------

async function checkLogin() {
    const data = await api("/api/admin/status");

    if (!data.logged_in) {
        window.location.replace("/admin");
        throw new Error("Please sign in again.");
    }
}


// ---------------- CLEAR ACTIVITY ----------------

$("clearActivityBtn").addEventListener("click", () => {
    if (!confirm("Clear all activity history from this browser?")) {
        return;
    }

    localStorage.removeItem("seatwiseActivities");

    renderActivities();

    notify("Activity history cleared.");
});


// ---------------- NAVIGATION ----------------

document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", () => {
        $("sidebar").classList.remove("open");

        document.querySelectorAll(".nav-link").forEach(item => {
            item.classList.remove("active");
        });

        link.classList.add("active");
    });
});

$("menuToggle").addEventListener("click", () => {
    $("sidebar").classList.toggle("open");
});


// ---------------- SEARCH AND FILTER ----------------

$("studentSearch").addEventListener("input", renderStudents);

$("subjectFilter").addEventListener("change", renderStudents);


// ---------------- BUTTON EVENTS ----------------

$("studentForm").addEventListener("submit", saveStudent);

$("cancelEditBtn").addEventListener("click", resetStudentForm);

$("moveForm").addEventListener("submit", moveStudent);

$("generateBtn").addEventListener("click", generateSeating);

$("refreshBtn").addEventListener("click", async () => {
    try {
        await refreshAll();
        notify("Dashboard refreshed.");
    } catch (error) {
        notify(error.message, true);
    }
});

$("printBtn").addEventListener("click", () => {
    window.print();
});

$("logoutBtn").addEventListener("click", logout);

$("sidebarLogout").addEventListener("click", logout);


// ---------------- START DASHBOARD ----------------

(async function init() {
    initTheme();
    updateDate();
    renderActivities();

    try {
        await checkLogin();
        await refreshAll();

    } catch (error) {
        if (error.message !== "Please sign in again.") {
            notify(error.message, true);
        }
    }
})();