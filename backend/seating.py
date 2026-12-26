
from graph_coloring import assign_seats

def generate_seating(students, classrooms):
    result = []
    remaining = students.copy()

    for room in classrooms:
        capacity = room["benches"] * room["seats_per_bench"]

        if not remaining:
            break

        seats, remaining = assign_seats(remaining, capacity)

        result.append({
            "room": room["room"],
            "benches": room["benches"],
            "seats_per_bench": room["seats_per_bench"],
            "seats": seats
        })

    return result, remaining
