"""build_dataset.py - regenerates data/places.json.

The road graph is hand-designed: which places exist, where they are, which roads
join them, what type each road is and how winding it is. Road length and drive
time are then *derived* the same way for every road so they are consistent:

    km      = straight-line (haversine) km  x  detour factor   (1.1 - 1.6)
    minutes = km / speed of the road type  + 2 min junction delay

Coordinates, opening hours and road figures are APPROXIMATE estimates made for
this academic prototype. They are not surveyed data. Check locally before travel.

Run from the backend folder:  python scripts/build_dataset.py
"""
import json
import math
import os

DATA_VERSION = 3

SPEED_KMH = {          # typical average speed for each road type
    "motorway": 100,   # M-1
    "highway": 60,     # GT Road, Kashmir Highway, Fateh Jang road
    "local": 40,       # town and district roads
    "hill": 25,        # winding hill roads
}

INTERESTS = ["history", "nature", "photography", "religious", "family", "adventure", "food"]

# name: (lat, lng, kind)
NODES = {
    # starting points
    "Attock City": (33.7667, 72.3598, "start"),
    "Wah Cantt": (33.7710, 72.7511, "start"),
    "Islamabad": (33.6844, 73.0479, "start"),
    "Rawalpindi": (33.5973, 73.0479, "start"),
    # attractions
    "Attock Fort": (33.8930, 72.2440, "place"),
    "Attock Khurd": (33.8979, 72.2505, "place"),
    "Kund Park": (33.9150, 72.2330, "place"),
    "Begum Ki Sarai": (33.8790, 72.2680, "place"),
    "Hazro Bazaar": (33.9100, 72.4920, "place"),
    "Tarbela Dam": (34.0880, 72.6930, "place"),
    "Makhad Sharif": (33.1180, 71.7520, "place"),
    "Panja Sahib": (33.8196, 72.6890, "place"),
    "Wah Garden": (33.7977, 72.7513, "place"),
    "Taxila Museum": (33.7467, 72.8281, "place"),
    "Sirkap": (33.7550, 72.8300, "place"),
    "Dharmarajika Stupa": (33.7400, 72.8440, "place"),
    "Jaulian Monastery": (33.7650, 72.8850, "place"),
    "Khanpur Dam": (33.8050, 72.9330, "place"),
    "Shah Allah Ditta Caves": (33.7150, 72.9400, "place"),
    "Golra Railway Museum": (33.6940, 72.9810, "place"),
    "Faisal Mosque": (33.7295, 73.0372, "place"),
    "Daman-e-Koh": (33.7400, 73.0580, "place"),
    "Saidpur Village": (33.7420, 73.0660, "place"),
    "Margalla Trail 3": (33.7370, 73.0750, "place"),
    "Pakistan Monument": (33.6930, 73.0690, "place"),
    "Lok Virsa Museum": (33.6890, 73.0760, "place"),
    "Raja Bazaar": (33.6160, 73.0600, "place"),
    "Ayub National Park": (33.5620, 73.0820, "place"),
    # road junctions
    "Attock Bridge Jct": (33.8985, 72.2480, "junction"),
    "GT Road Jct": (33.8500, 72.5000, "junction"),
    "Attock Interchange": (33.8100, 72.4200, "junction"),
    "Burhan Interchange": (33.7900, 72.6300, "junction"),
    "Ghazi Jct": (34.0200, 72.6400, "junction"),
    "Haripur": (33.9946, 72.9330, "junction"),
    "Taxila Jct": (33.7600, 72.8000, "junction"),
    "Golra Mor": (33.6900, 72.9900, "junction"),
    "Fateh Jang": (33.5650, 72.6380, "junction"),
    "Pindigheb": (33.2400, 72.2650, "junction"),
    "Margalla Jct": (33.7100, 73.0600, "junction"),
    "Faizabad": (33.6620, 73.0840, "junction"),
}

# name: (open, close, visit minutes, tags, description)
PLACES = {
    "Attock Fort": ("09:00", "17:00", 60, ["history", "photography"],
                    "Mughal fort built by Akbar in 1581 above the Indus. Public access can be limited."),
    "Attock Khurd": ("08:00", "18:00", 45, ["history", "photography"],
                     "Old railway town beside the Attock bridges, where the Kabul River meets the Indus."),
    "Kund Park": ("09:00", "19:00", 90, ["nature", "photography", "family"],
                  "Riverside picnic park on the Indus with open lawns and water views."),
    "Begum Ki Sarai": ("08:00", "17:00", 30, ["history", "photography"],
                       "Mughal-era travellers' inn on the old Grand Trunk route near Attock."),
    "Hazro Bazaar": ("10:00", "21:00", 45, ["food", "photography"],
                     "Busy market town of the Chhachh plain, known for its sweets and snacks."),
    "Tarbela Dam": ("09:00", "16:00", 60, ["nature", "photography"],
                    "One of the world's largest earth-filled dams. Visits may need prior permission."),
    "Makhad Sharif": ("06:00", "20:00", 60, ["religious", "history"],
                      "Historic shrine town on the Indus in the south of Attock district."),
    "Panja Sahib": ("07:00", "18:00", 60, ["religious", "history", "photography"],
                    "Gurdwara Panja Sahib in Hasan Abdal, a major Sikh pilgrimage site."),
    "Wah Garden": ("08:00", "18:00", 60, ["nature", "history", "photography", "family"],
                   "Mughal-era garden with shaded paths and water channels."),
    "Taxila Museum": ("09:00", "16:30", 90, ["history"],
                      "Gandhara sculpture and finds from the ancient city of Taxila."),
    "Sirkap": ("08:30", "17:00", 60, ["history", "photography"],
               "Excavated Indo-Greek city with the double-headed eagle stupa."),
    "Dharmarajika Stupa": ("08:30", "17:00", 45, ["history", "photography"],
                           "Large Buddhist stupa complex from the Mauryan period."),
    "Jaulian Monastery": ("08:30", "17:00", 60, ["history", "photography", "adventure"],
                          "Hilltop Buddhist monastery reached by a steep path."),
    "Khanpur Dam": ("08:00", "18:00", 120, ["nature", "adventure", "family"],
                    "Reservoir in the hills with boating, jet skis and picnic spots."),
    "Shah Allah Ditta Caves": ("08:00", "18:00", 60, ["history", "nature", "adventure"],
                               "Ancient Buddhist caves under a banyan tree on the old Taxila route."),
    "Golra Railway Museum": ("09:00", "16:00", 60, ["history", "family"],
                             "Victorian railway station with old engines, carriages and signals."),
    "Faisal Mosque": ("05:00", "22:00", 45, ["religious", "photography"],
                      "Pakistan's national mosque at the foot of the Margalla Hills. Closed to visitors at prayer times."),
    "Daman-e-Koh": ("08:00", "22:00", 60, ["nature", "photography", "family"],
                    "Hillside viewpoint over Islamabad in the Margalla Hills."),
    "Saidpur Village": ("10:00", "23:00", 75, ["food", "history", "photography"],
                        "Restored Mughal-era village with restaurants and old temples."),
    "Margalla Trail 3": ("06:00", "18:00", 120, ["adventure", "nature"],
                         "Popular hiking trail up to Pir Sohawa in the Margalla Hills."),
    "Pakistan Monument": ("09:00", "21:00", 45, ["history", "photography", "family"],
                          "Petal-shaped national monument on Shakarparian hill."),
    "Lok Virsa Museum": ("09:00", "17:00", 75, ["history", "family"],
                         "Museum of Pakistan's folk heritage, crafts and music."),
    "Raja Bazaar": ("10:00", "21:00", 60, ["food", "photography"],
                    "Crowded old bazaar of Rawalpindi with street food and spice markets."),
    "Ayub National Park": ("08:00", "20:00", 75, ["nature", "family"],
                           "Large park with a lake, boating and play areas."),
}

# (a, b, road type, detour factor, closed_by_default, closure reason)
ROADS = [
    ("Attock City", "Attock Bridge Jct", "highway", 1.2, False, ""),
    ("Attock City", "GT Road Jct", "highway", 1.25, False, ""),
    ("Attock City", "Attock Interchange", "local", 1.2, False, ""),
    ("Attock City", "Pindigheb", "highway", 1.3, False, ""),
    ("Attock Bridge Jct", "GT Road Jct", "highway", 1.2, False, ""),
    ("Attock Bridge Jct", "Attock Fort", "local", 1.3, False, ""),
    ("Attock Bridge Jct", "Attock Khurd", "local", 1.3, False, ""),
    ("Attock Fort", "Attock Khurd", "local", 1.4, False, ""),
    ("Attock Bridge Jct", "Kund Park", "local", 1.3, False, ""),
    ("Attock Khurd", "Kund Park", "local", 1.4, False, ""),
    ("Attock Bridge Jct", "Begum Ki Sarai", "local", 1.3, False, ""),
    ("Begum Ki Sarai", "GT Road Jct", "highway", 1.25, False, ""),
    ("GT Road Jct", "Hazro Bazaar", "local", 1.3, False, ""),
    ("Hazro Bazaar", "Ghazi Jct", "local", 1.3, False, ""),
    ("Ghazi Jct", "Tarbela Dam", "local", 1.35, False, ""),
    ("Ghazi Jct", "Haripur", "local", 1.35, False, ""),
    ("Haripur", "Tarbela Dam", "local", 1.3, False, ""),
    ("Haripur", "Khanpur Dam", "local", 1.35, False, ""),
    ("Haripur", "Panja Sahib", "highway", 1.25, False, ""),
    ("GT Road Jct", "Panja Sahib", "highway", 1.2, False, ""),
    ("Attock Interchange", "Burhan Interchange", "motorway", 1.35, False, ""),
    ("Burhan Interchange", "Panja Sahib", "local", 1.3, False, ""),
    ("Burhan Interchange", "Golra Mor", "motorway", 1.35, False, ""),
    ("Panja Sahib", "Wah Garden", "highway", 1.2, False, ""),
    ("Panja Sahib", "Taxila Jct", "highway", 1.2, False, ""),
    ("Wah Garden", "Taxila Jct", "local", 1.3, False, ""),
    ("Wah Cantt", "Wah Garden", "local", 1.3, False, ""),
    ("Wah Cantt", "Taxila Jct", "local", 1.3, False, ""),
    ("Taxila Jct", "Taxila Museum", "local", 1.3, False, ""),
    ("Taxila Museum", "Sirkap", "local", 1.4, False, ""),
    ("Taxila Museum", "Dharmarajika Stupa", "local", 1.4, False, ""),
    ("Sirkap", "Jaulian Monastery", "hill", 1.4, False, ""),
    ("Taxila Museum", "Jaulian Monastery", "hill", 1.35, False, ""),
    ("Jaulian Monastery", "Khanpur Dam", "local", 1.4, False, ""),
    ("Taxila Jct", "Golra Mor", "highway", 1.2, False, ""),
    ("Golra Mor", "Shah Allah Ditta Caves", "local", 1.3, False, ""),
    ("Taxila Jct", "Shah Allah Ditta Caves", "hill", 1.4, False, ""),
    ("Golra Mor", "Golra Railway Museum", "local", 1.3, False, ""),
    ("Golra Mor", "Islamabad", "highway", 1.2, False, ""),
    ("Golra Mor", "Fateh Jang", "highway", 1.25, False, ""),
    ("Golra Mor", "Faisal Mosque", "local", 1.3, False, ""),
    ("Fateh Jang", "Pindigheb", "highway", 1.25, False, ""),
    ("Pindigheb", "Makhad Sharif", "local", 1.35, True, "Closed by river flooding"),
    ("Islamabad", "Margalla Jct", "local", 1.3, False, ""),
    ("Islamabad", "Faisal Mosque", "local", 1.3, False, ""),
    ("Margalla Jct", "Faisal Mosque", "local", 1.3, False, ""),
    ("Margalla Jct", "Daman-e-Koh", "hill", 1.6, True, "Closed by a landslide"),
    ("Margalla Jct", "Saidpur Village", "local", 1.3, False, ""),
    ("Saidpur Village", "Daman-e-Koh", "hill", 1.6, False, ""),
    ("Saidpur Village", "Margalla Trail 3", "local", 1.3, False, ""),
    ("Islamabad", "Pakistan Monument", "local", 1.3, False, ""),
    ("Pakistan Monument", "Lok Virsa Museum", "local", 1.3, False, ""),
    ("Islamabad", "Faizabad", "highway", 1.25, False, ""),
    ("Faizabad", "Pakistan Monument", "local", 1.3, False, ""),
    ("Faizabad", "Rawalpindi", "highway", 1.3, False, ""),
    ("Rawalpindi", "Raja Bazaar", "local", 1.4, False, ""),
    ("Rawalpindi", "Ayub National Park", "local", 1.3, False, ""),
]

JUNCTION_DELAY = 2   # minutes lost at the junction / turning on to the road


def haversine_km(a, b):
    lat1, lng1 = map(math.radians, a)
    lat2, lng2 = map(math.radians, b)
    x = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lng2 - lng1) / 2) ** 2
    return 6371 * 2 * math.asin(math.sqrt(x))


def build():
    roads = []
    for i, (a, b, kind, detour, closed, reason) in enumerate(ROADS, start=1):
        straight = haversine_km(NODES[a][:2], NODES[b][:2])
        km = round(straight * detour, 1)
        minutes = round(km / SPEED_KMH[kind] * 60 + JUNCTION_DELAY)
        roads.append({"id": i, "a": a, "b": b, "type": kind, "km": km, "minutes": minutes,
                      "closed": closed, "reason": reason})
    return {
        "version": DATA_VERSION,
        "note": ("Prototype dataset. Coordinates, opening hours and road figures are approximate "
                 "estimates (km = straight-line distance x detour factor, minutes = km / road-type "
                 "speed + 2). Confirm them locally before real use."),
        "interests": INTERESTS,
        "nodes": {n: {"lat": v[0], "lng": v[1], "kind": v[2]} for n, v in NODES.items()},
        "places": {n: {"open": v[0], "close": v[1], "visit_minutes": v[2], "tags": v[3], "description": v[4]}
                   for n, v in PLACES.items()},
        "roads": roads,
    }


if __name__ == "__main__":
    out = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "data", "places.json")
    data = build()
    with open(out, "w", encoding="utf-8") as f:
        json.dump(data, f, indent=1, ensure_ascii=False)
    print(f"Wrote {out}: {len(data['nodes'])} nodes, {len(data['places'])} places, {len(data['roads'])} roads")
