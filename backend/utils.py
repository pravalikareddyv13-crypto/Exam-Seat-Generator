
import csv
import json

def read_students(filename):
    with open(filename, "r", newline="", encoding="utf-8-sig") as file:

        sample = file.read(4096)
        file.seek(0)

        try:
            dialect = csv.Sniffer().sniff(sample, delimiters=",;\t")
        except csv.Error:
            dialect = csv.excel

        reader = csv.reader(file, dialect)

        rows = [row for row in reader if row and any(x.strip() for x in row)]

        if not rows:
            return []

        headers = [h.strip() for h in rows[0]]

        print("CSV HEADERS:", headers)

        students = []

        for row in rows[1:]:
            if len(row) != len(headers):
                raise ValueError("CSV columns do not match the headings")

            student = dict(zip(headers, [x.strip() for x in row]))
            students.append(student)

        return students


def read_classrooms(filename):
    with open(filename, "r", encoding="utf-8") as file:
        return json.load(file)["classrooms"]
