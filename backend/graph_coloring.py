def assign_seats(students, total_seats):
    seats = []
    remaining = students.copy()

    while remaining and len(seats) < total_seats:
        for student in remaining:
            if not seats or seats[-1]["Subject"] != student["Subject"]:
                seats.append(student)
                remaining.remove(student)
                break
        else:
            break

    return seats, remaining
