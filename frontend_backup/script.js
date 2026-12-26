
let allStudents = [];

function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

async function generateSeats() {

    const result = document.getElementById("result");
    const button = document.getElementById("generateBtn");

    button.disabled = true;
    button.textContent = "Generating...";
    result.innerHTML = "<p>Generating seating arrangement...</p>";

    try {

        const response = await fetch("/generate");

        if (!response.ok) {
            throw new Error("Backend failed to generate seating.");
        }

        const data = await response.json();

        allStudents = [];
        let totalCapacity = 0;
        let roomHTML = "";

        data.seating.forEach(room => {

            const capacity = room.benches * room.seats_per_bench;
            totalCapacity += capacity;

            roomHTML += `<div class="room">
                <h3>${escapeHTML(room.room)}</h3>
                <p>${room.benches} benches | ${capacity} seats</p>`;

            for (let i = 0; i < capacity; i += room.seats_per_bench) {

                roomHTML += `<div class="bench">`;

                for (let j = 0; j < room.seats_per_bench; j++) {

                    const index = i + j;
                    const student = room.seats[index];

                    roomHTML += `<div class="seat">`;

                    if (student) {

                        roomHTML += `
                            <strong>${escapeHTML(student.Roll_Number)}</strong>
                            <br>
                            ${escapeHTML(student.Subject)}
                        `;

                        allStudents.push({
                            roll: student.Roll_Number,
                            subject: student.Subject,
                            room: room.room,
                            bench: Math.floor(index / room.seats_per_bench) + 1,
                            seat: j + 1
                        });

                    } else {
                        roomHTML += "Empty";
                    }

                    roomHTML += `</div>`;
                }

                roomHTML += `</div>`;
            }

            roomHTML += `</div>`;
        });

        result.innerHTML = roomHTML || "<p>No classrooms available.</p>";

        document.getElementById("totalStudents").textContent =
            allStudents.length + data.unassigned.length;

        document.getElementById("assignedStudents").textContent =
            allStudents.length;

        document.getElementById("availableSeats").textContent =
            totalCapacity;

        document.getElementById("totalRooms").textContent =
            data.seating.length;

        displayStudents(allStudents);
        displayUnassigned(data.unassigned);

    } catch (error) {

        result.innerHTML = `<p class="error">${escapeHTML(error.message)}</p>`;
        console.error(error);

    } finally {

        button.disabled = false;
        button.textContent = "Generate Seating";
    }
}

function displayStudents(students) {

    const table = document.getElementById("studentTable");

    if (students.length === 0) {
        table.innerHTML = `<tr><td colspan="5">No assigned students.</td></tr>`;
        return;
    }

    table.innerHTML = students.map(student => `
        <tr>
            <td>${escapeHTML(student.roll)}</td>
            <td>${escapeHTML(student.subject)}</td>
            <td>${escapeHTML(student.room)}</td>
            <td>${student.bench}</td>
            <td>${student.seat}</td>
        </tr>
    `).join("");
}

function displayUnassigned(students) {

    const section = document.getElementById("unassigned");

    if (students.length === 0) {
        section.innerHTML = "<p class='success'>All students assigned successfully!</p>";
        return;
    }

    section.innerHTML = students.map(student =>
        `<span class="unassigned-item">
            ${escapeHTML(student.Roll_Number)} - ${escapeHTML(student.Subject)}
        </span>`
    ).join("");
}

document.getElementById("searchStudent").addEventListener("input", function () {

    const query = this.value.toLowerCase();

    const filtered = allStudents.filter(student =>
        String(student.roll).toLowerCase().includes(query) ||
        String(student.subject).toLowerCase().includes(query)
    );

    displayStudents(filtered);
});

document.getElementById("generateBtn").addEventListener("click", generateSeats);

document.getElementById("printBtn").addEventListener("click", () => window.print());
