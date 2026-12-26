

import os
import csv
import json
import copy
from functools import wraps

from flask import (
    Flask,
    jsonify,
    request,
    session,
    send_from_directory,
    redirect
)

from utils import read_students, read_classrooms
from seating import generate_seating


# ---------------- PROJECT PATHS ----------------

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

DATA_DIR = os.path.join(BASE_DIR, "data")
FRONTEND_DIR = os.path.join(BASE_DIR, "frontend")

STUDENTS_FILE = os.path.join(DATA_DIR, "students.csv")
CLASSROOMS_FILE = os.path.join(DATA_DIR, "classrooms.json")
SEATING_FILE = os.path.join(DATA_DIR, "current_seating.json")


# ---------------- FLASK CONFIGURATION ----------------

os.makedirs(DATA_DIR, exist_ok=True)

app = Flask(__name__, static_folder=FRONTEND_DIR)

# Secret key for local development
app.secret_key = "exam-seat-optimizer-local-secret-key"

app.config["SESSION_COOKIE_HTTPONLY"] = True
app.config["SESSION_COOKIE_SAMESITE"] = "Lax"


# FIXED TEACHER LOGIN CREDENTIALS

ADMIN_USERNAME = "teacher"
ADMIN_PASSWORD = "Exam@123"


# ---------------- ADMIN SECURITY ----------------

def admin_required(function):

    @wraps(function)
    def wrapper(*args, **kwargs):

        if not session.get("teacher_logged_in"):
            return jsonify({
                "error": "Please log in as a teacher."
            }), 401

        return function(*args, **kwargs)

    return wrapper


# ---------------- SAVE STUDENTS ----------------

def save_students(students):

    with open(
        STUDENTS_FILE,
        "w",
        newline="",
        encoding="utf-8"
    ) as file:

        writer = csv.DictWriter(
            file,
            fieldnames=["Roll_Number", "Subject"]
        )

        writer.writeheader()
        writer.writerows(students)


# ---------------- SAVE SEATING ----------------

def save_seating(seating, unassigned):

    with open(SEATING_FILE, "w", encoding="utf-8") as file:

        json.dump(
            {
                "seating": seating,
                "unassigned": unassigned
            },
            file,
            indent=4
        )


# ---------------- GENERATE SEATING ----------------

def create_seating():

    students = read_students(STUDENTS_FILE)
    classrooms = read_classrooms(CLASSROOMS_FILE)

    generated, unassigned = generate_seating(
        students,
        classrooms
    )

    generated_by_room = {
        room["room"]: room for room in generated
    }

    seating = []

    for classroom in classrooms:

        room_name = classroom["room"]

        capacity = (
            classroom["benches"]
            * classroom["seats_per_bench"]
        )

        room_data = generated_by_room.get(room_name, {})

        seats = room_data.get("seats", [])
        seats = seats[:capacity]

        seats += [None] * (capacity - len(seats))

        seating.append({
            "room": room_name,
            "benches": classroom["benches"],
            "seats_per_bench": classroom["seats_per_bench"],
            "seats": seats
        })

    save_seating(seating, unassigned)

    return {
        "seating": seating,
        "unassigned": unassigned
    }


# ---------------- GET SAVED SEATING ----------------

def get_seating():

    if os.path.exists(SEATING_FILE):

        try:

            with open(SEATING_FILE, "r", encoding="utf-8") as file:
                data = json.load(file)

            if (
                isinstance(data, dict)
                and isinstance(data.get("seating"), list)
                and isinstance(data.get("unassigned"), list)
                and data["seating"]
            ):

                return data

        except (json.JSONDecodeError, OSError):

            print("Saved seating file is invalid. Regenerating...")

    return create_seating()


# ---------------- HOME PAGE ----------------
@app.route("/")
def home():
    return redirect("/admin")

# ---------------- ADMIN PAGE ----------------

@app.route("/admin")
def admin_page():

    if session.get("teacher_logged_in"):

        return send_from_directory(
            FRONTEND_DIR,
            "admin.html"
        )

    return send_from_directory(
        FRONTEND_DIR,
        "login.html"
    )


# ---------------- FRONTEND FILES ----------------

@app.route("/<path:filename>")
def static_files(filename):

    return send_from_directory(
        FRONTEND_DIR,
        filename
    )


# ---------------- PUBLIC SEATING VIEW ----------------

@app.route("/generate")
def generate():

    return jsonify(get_seating())


# ---------------- TEACHER LOGIN ----------------

@app.route("/api/admin/login", methods=["POST"])
def admin_login():

    data = request.get_json(silent=True) or {}

    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))

    if (
        username == ADMIN_USERNAME
        and password == ADMIN_PASSWORD
    ):

        session["teacher_logged_in"] = True

        return jsonify({
            "message": "Login successful"
        }), 200

    return jsonify({
        "error": "Incorrect username or password"
    }), 401


# ---------------- TEACHER LOGOUT ----------------

@app.route("/api/admin/logout", methods=["POST"])
@admin_required
def admin_logout():

    session.clear()

    return jsonify({
        "message": "Logged out successfully"
    })


# ---------------- LOGIN STATUS ----------------

@app.route("/api/admin/status")
def admin_status():

    return jsonify({
        "logged_in": bool(
            session.get("teacher_logged_in")
        )
    })


# ---------------- GET ALL STUDENTS ----------------

@app.route("/api/admin/students", methods=["GET"])
@admin_required
def get_students():

    return jsonify(
        read_students(STUDENTS_FILE)
    )


# ---------------- ADD STUDENT ----------------

@app.route("/api/admin/students", methods=["POST"])
@admin_required
def add_student():

    data = request.get_json(silent=True) or {}

    roll = str(data.get("Roll_Number", "")).strip()
    subject = str(data.get("Subject", "")).strip()

    if not roll or not subject:

        return jsonify({
            "error": "Enter both roll number and subject."
        }), 400

    students = read_students(STUDENTS_FILE)

    if any(
        s["Roll_Number"] == roll
        for s in students
    ):

        return jsonify({
            "error": "This roll number already exists."
        }), 400

    students.append({
        "Roll_Number": roll,
        "Subject": subject
    })

    save_students(students)

    if os.path.exists(SEATING_FILE):
        os.remove(SEATING_FILE)

    return jsonify({
        "message": "Student added successfully"
    })


# ---------------- EDIT STUDENT ----------------

@app.route("/api/admin/students/<roll>", methods=["PUT"])
@admin_required
def edit_student(roll):

    data = request.get_json(silent=True) or {}

    students = read_students(STUDENTS_FILE)

    new_roll = str(data.get("Roll_Number", "")).strip()
    subject = str(data.get("Subject", "")).strip()

    if not new_roll or not subject:

        return jsonify({
            "error": "Enter both roll number and subject."
        }), 400

    student = next(
        (
            s for s in students
            if s["Roll_Number"] == roll
        ),
        None
    )

    if student is None:

        return jsonify({
            "error": "Student not found."
        }), 404

    if new_roll != roll and any(
        s["Roll_Number"] == new_roll
        for s in students
    ):

        return jsonify({
            "error": "That roll number already exists."
        }), 400

    student["Roll_Number"] = new_roll
    student["Subject"] = subject

    save_students(students)

    if os.path.exists(SEATING_FILE):
        os.remove(SEATING_FILE)

    return jsonify({
        "message": "Student updated successfully"
    })


# ---------------- DELETE STUDENT ----------------

@app.route("/api/admin/students/<roll>", methods=["DELETE"])
@admin_required
def delete_student(roll):

    students = read_students(STUDENTS_FILE)

    updated = [
        s for s in students
        if s["Roll_Number"] != roll
    ]

    if len(updated) == len(students):

        return jsonify({
            "error": "Student not found."
        }), 404

    save_students(updated)

    if os.path.exists(SEATING_FILE):
        os.remove(SEATING_FILE)

    return jsonify({
        "message": "Student deleted successfully"
    })


# ---------------- VIEW ADMIN SEATING ----------------

@app.route("/api/admin/seating", methods=["GET"])
@admin_required
def admin_seating():

    return jsonify(get_seating())


# ---------------- REGENERATE SEATING ----------------

@app.route("/api/admin/generate", methods=["POST"])
@admin_required
def regenerate_seating():

    return jsonify(create_seating())


# ---------------- MANUAL SEATING CHANGE ----------------

@app.route("/api/admin/move", methods=["POST"])
@admin_required
def move_student():

    data = request.get_json(silent=True) or {}

    roll = str(data.get("roll", "")).strip()
    target_room = str(data.get("room", "")).strip()

    try:

        target_bench = int(data.get("bench"))
        target_seat = int(data.get("seat"))

    except (TypeError, ValueError):

        return jsonify({
            "error": "Bench and seat must be numbers."
        }), 400

    if not roll or not target_room:

        return jsonify({
            "error": "Missing student or room details."
        }), 400

    arrangement = get_seating()

    seating = arrangement["seating"]
    unassigned = arrangement["unassigned"]

    source_student = None
    source_position = None

    # Find student in existing seating

    for room in seating:

        for index, student in enumerate(room["seats"]):

            if student and student["Roll_Number"] == roll:

                source_student = student
                source_position = (room, index)
                break

        if source_student:
            break

    # Find student in unassigned list

    unassigned_student = next(
        (
            s for s in unassigned
            if s["Roll_Number"] == roll
        ),
        None
    )

    if source_student is None and unassigned_student is None:

        return jsonify({
            "error": "Student not found."
        }), 404

    # Find destination classroom

    destination = next(
        (
            r for r in seating
            if r["room"] == target_room
        ),
        None
    )

    if destination is None:

        return jsonify({
            "error": "Classroom not found."
        }), 404

    # Validate destination position

    if not (
        1 <= target_bench <= destination["benches"]
        and 1 <= target_seat <= destination["seats_per_bench"]
    ):

        return jsonify({
            "error": "Invalid bench or seat number."
        }), 400

    target_index = (
        (target_bench - 1)
        * destination["seats_per_bench"]
        + target_seat - 1
    )
    if source_position:
     source_room, source_index = source_position

    if source_room is destination and source_index == target_index:
        return jsonify({
            "error": "Student is already sitting in this seat."
        }), 400
    occupant = destination["seats"][target_index]

    # Unassigned students cannot overwrite occupied seats

    if source_position is None and occupant is not None:

        return jsonify({
            "error": "This seat is already occupied."
        }), 400

    # Backup original arrangement

    old_seating = copy.deepcopy(seating)
    old_unassigned = copy.deepcopy(unassigned)

    # Move or swap students

    if source_position:

        source_room, source_index = source_position

        source_room["seats"][source_index] = occupant

    else:

        unassigned.remove(unassigned_student)

    destination["seats"][target_index] = (
        source_student or unassigned_student
    )

    # Check same-subject bench conflicts

    for room in seating:

        per_bench = room["seats_per_bench"]

        for start in range(
            0,
            len(room["seats"]),
            per_bench
        ):

            bench_students = room["seats"][
                start:start + per_bench
            ]

            subjects = [
                s["Subject"]
                for s in bench_students
                if s
            ]

            if len(subjects) != len(set(subjects)):

                seating[:] = old_seating
                unassigned[:] = old_unassigned

                return jsonify({
                    "error": (
                        "Conflict! Students with the same "
                        "subject cannot sit on the same bench."
                    )
                }), 400

    # Save updated seating

    save_seating(seating, unassigned)

    return jsonify({
        "message": "Seating position updated successfully.",
        "seating": seating
    }), 200


# ---------------- RUN FLASK APPLICATION ----------------

if __name__ == "__main__":

    app.run(
        debug=True,
        host="127.0.0.1",
        port=5000
    )