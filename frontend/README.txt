EXAM SEAT & BENCH CONFLICT OPTIMIZER — FRONTEND UPGRADE

FILES
- index.html
- login.html, login.css, login.js
- admin.html, admin.css, admin.js

INSTALL
1. Stop Flask with Ctrl+C.
2. In your project, open the frontend folder.
3. Back up your existing frontend folder (copy it and rename the copy frontend_backup).
4. Copy all files from this ZIP's frontend folder into your project's frontend folder, replacing files with the same names.
5. In backend/app.py:
   - Add `redirect` to the Flask imports.
   - Replace the / route with:
       @app.route("/")
       def home():
           return redirect("/admin")
6. Save all files.
7. Start from the project root:
       python backend/app.py
8. Open:
       http://127.0.0.1:5000/
9. Login:
       Username: teacher
       Password: Exam@123

BACKEND API EXPECTED
- GET /api/admin/status
- POST /api/admin/login
- POST /api/admin/logout
- GET /api/admin/students
- POST /api/admin/students
- PUT /api/admin/students/<roll>
- DELETE /api/admin/students/<roll>
- GET /api/admin/seating
- POST /api/admin/generate
- POST /api/admin/move

The frontend expects seating JSON with:
{ "seating": [{"room":"Room 101","benches":5,"seats_per_bench":2,"seats":[student_or_null,...]}],
  "unassigned": [] }
Each student is expected to contain Roll_Number and Subject.
The move endpoint expects JSON keys: roll, room, bench, seat.

IMPORTANT
- Do not replace utils.py, seating.py, graph_coloring.py, students.csv or classrooms.json.
- This is a local development setup, not a production-secure deployment.
- If a feature returns an error, share the exact terminal traceback and browser message rather than replacing the backend blindly.
