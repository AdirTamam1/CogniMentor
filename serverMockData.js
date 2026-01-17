"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SERVER_MOCK_DATA = void 0;
exports.SERVER_MOCK_DATA = {
    "systemUsers": [
        {
            "id": "23456",
            "password": "password",
            "firstName": "יהודית",
            "lastName": "לוי",
            "role": "Researcher",
            "type": "researcher",
            "status": "Active"
        },
        {
            "id": "99999",
            "password": "admin",
            "firstName": "Admin",
            "lastName": "User",
            "role": "Admin",
            "type": "teacher",
            "status": "Active"
        }
    ],
    "participants": [
        {
            "id": "1",
            "participantId": "12345",
            "firstName": "יוסי",
            "lastName": "כהן",
            "gender": 1,
            "age": 10.5,
            "group": 1,
            "subgroup": 0,
            "schoolId": 4444,
            "cityId": 5000,
            "diagnosis": 0,
            "medication": 0,
            "ses": 2,
            "school": "Begin Elementary",
            "city": "Tel Aviv",
            "avatarId": "01",
            "sessionCount": 1,
            "practiceIndex": 0,
            "status": "Active",
            "createdAt": "15-03-2025",
            "updatedAt": "20-05-2025"
        },
        {
            "id": "2",
            "participantId": "67890",
            "firstName": "Dana",
            "lastName": "Levi",
            "gender": 2,
            "age": 11,
            "group": 0,
            "subgroup": 0,
            "schoolId": 4444,
            "cityId": 5001,
            "diagnosis": 0,
            "medication": 0,
            "ses": 2,
            "school": "Golda Meir",
            "city": "Haifa",
            "avatarId": "02",
            "sessionCount": 1,
            "practiceIndex": 0,
            "status": "Inactive",
            "createdAt": "10-02-2025",
            "updatedAt": "18-05-2025"
        },
        {
            "id": "3",
            "participantId": "34567",
            "firstName": "Nir",
            "lastName": "Ron",
            "gender": 1,
            "age": 9.5,
            "group": 1,
            "subgroup": 1,
            "schoolId": 4445,
            "cityId": 5002,
            "diagnosis": 1,
            "medication": 0,
            "ses": 1,
            "school": "Yehuda HaNasi",
            "city": "Jerusalem",
            "avatarId": "04",
            "sessionCount": 1,
            "practiceIndex": 0,
            "status": "Active",
            "createdAt": "25-04-2025",
            "updatedAt": "24-05-2025"
        },
        {
            "id": "4",
            "participantId": "45678",
            "firstName": "Noa",
            "lastName": "Shahar",
            "gender": 2,
            "age": 12,
            "group": 0,
            "subgroup": 0,
            "schoolId": 4446,
            "cityId": 5003,
            "diagnosis": 0,
            "medication": 0,
            "ses": 3,
            "school": "Makif D",
            "city": "Be'er Sheva",
            "avatarId": "05",
            "sessionCount": 1,
            "practiceIndex": 0,
            "status": "Active",
            "createdAt": "05-01-2025",
            "updatedAt": "22-05-2025"
        },
        {
            "id": "5",
            "participantId": "56789",
            "firstName": "Tal",
            "lastName": "Friedman",
            "gender": 1,
            "age": 11.2,
            "group": 1,
            "subgroup": 1,
            "schoolId": 4447,
            "cityId": 5004,
            "diagnosis": 0,
            "medication": 1,
            "ses": 2,
            "school": "Tichon H",
            "city": "Netanya",
            "avatarId": "06",
            "sessionCount": 1,
            "practiceIndex": 0,
            "status": "Inactive",
            "createdAt": "12-03-2025",
            "updatedAt": "19-05-2025"
        }
    ],
    "avatars": [
        { "id": "01", "src": "https://api.dicebear.com/7.x/avataaars/svg?seed=Felix" },
        { "id": "02", "src": "https://api.dicebear.com/7.x/avataaars/svg?seed=Aneka" },
        { "id": "03", "src": "https://api.dicebear.com/7.x/avataaars/svg?seed=Bob" },
        { "id": "04", "src": "https://api.dicebear.com/7.x/bottts/svg?seed=Cuddles" },
        { "id": "05", "src": "https://api.dicebear.com/7.x/fun-emoji/svg?seed=Mouth" },
        { "id": "06", "src": "https://api.dicebear.com/7.x/lorelei/svg?seed=Ginger" },
        { "id": "07", "src": "https://api.dicebear.com/7.x/notionists/svg?seed=Abby" },
        { "id": "08", "src": "https://api.dicebear.com/7.x/open-peeps/svg?seed=Bella" }
    ],
    "exercises": [
        {
            "id": "SQ11-A",
            "sequence": "SQ11-A",
            "rules": ["Color changes: Green -> Red -> Blue -> Yellow", "Size remains 4", "Position rotates clockwise"],
            "boards": [
                { "1": { "slots": { "0": { "id": "b1-c1", "color": "ya", "size": 4 } } } },
                { "2": { "slots": { "0": { "id": "b2-c1", "color": "ad", "size": 4 } } } },
                { "3": { "slots": { "0": { "id": "b3-c1", "color": "ka", "size": 4 } } } }
            ],
            "targetBoard": { "4": { "slots": { "0": { "id": "t-c1", "color": "tz", "size": 4 } } } }
        },
        {
            "id": "SQ12-L",
            "sequence": "SQ12-L",
            "rules": ["Number increases by 1", "Color remains Red", "Size remains 2", "Position moves +1 cell"],
            "boards": [
                { "1": { "slots": { "0": { "id": "b1-c1", "color": "ad", "size": 2 } } } },
                { "2": { "slots": { "0": { "id": "b2-c1", "color": "ad", "size": 2 }, "1": { "id": "b2-c2", "color": "ad", "size": 2 } } } },
                { "3": { "slots": { "0": { "id": "b3-c1", "color": "ad", "size": 2 }, "1": { "id": "b3-c2", "color": "ad", "size": 2 }, "2": { "id": "b3-c3", "color": "ad", "size": 2 } } } }
            ],
            "targetBoard": { "4": { "slots": { "0": { "id": "t-c1", "color": "ad", "size": 2 }, "1": { "id": "t-c2", "color": "ad", "size": 2 }, "2": { "id": "t-c3", "color": "ad", "size": 2 }, "3": { "id": "t-c4", "color": "ad", "size": 2 } } } }
        },
        {
            "id": "SQ13-L",
            "sequence": "SQ13-L",
            "page": 4,
            "rules": [
                "Number of sub-slots decreases by 1 (4 -> 3 -> 2 -> 1)",
                "Color changes: Green (ya) -> Blue (ka) -> Red (ad) -> Yellow (tz)",
                "Position remains constant at 8"
            ],
            "boards": [
                { "8": { "slots": { "0": { "id": "b1-c1-s1", "color": "ya", "size": 4 }, "1": { "id": "b1-c1-s2", "color": "ya", "size": 4 }, "2": { "id": "b1-c1-s3", "color": "ya", "size": 4 }, "3": { "id": "b1-c1-s4", "color": "ya", "size": 4 } } } },
                { "8": { "slots": { "0": { "id": "b2-c1-s1", "color": "ka", "size": 3 }, "1": { "id": "b2-c1-s2", "color": "ka", "size": 3 }, "2": { "id": "b2-c1-s3", "color": "ka", "size": 3 } } } },
                { "8": { "slots": { "0": { "id": "b3-c1-s1", "color": "ad", "size": 2 }, "1": { "id": "b3-c1-s2", "color": "ad", "size": 2 } } } }
            ],
            "targetBoard": { "8": { "slots": { "0": { "id": "t-c1-s1", "color": "tz", "size": 1 } } } }
        },
        {
            "id": "SQ14-L",
            "sequence": "SQ14-L",
            "page": 5,
            "rules": [
                "Number increases by 1 (1 -> 2 -> 3 -> 4)",
                "Color changes: Red (ad) -> Green (ya) -> Yellow (tz) -> Blue (ka)",
                "Position moves clockwise (4 -> 1 -> 2 -> 5)"
            ],
            "boards": [
                { "4": { "slots": { "0": { "id": "b1-c1", "color": "ad", "size": 1 } } } },
                { "1": { "slots": { "0": { "id": "b2-c1", "color": "ya", "size": 2 }, "1": { "id": "b2-c2", "color": "ya", "size": 2 } } } },
                { "2": { "slots": { "0": { "id": "b3-c1", "color": "tz", "size": 3 }, "1": { "id": "b3-c2", "color": "tz", "size": 3 }, "2": { "id": "b3-c3", "color": "tz", "size": 3 } } } }
            ],
            "targetBoard": { "5": { "slots": { "0": { "id": "t-c1", "color": "ka", "size": 4 }, "1": { "id": "t-c2", "color": "ka", "size": 4 }, "2": { "id": "t-c3", "color": "ka", "size": 4 }, "3": { "id": "t-c4", "color": "ka", "size": 4 } } } }
        },
        {
            "id": "SQ15-L",
            "sequence": "SQ15-L",
            "page": 6,
            "rules": [
                "Size remains constant (3)",
                "Color changes: Green (ya) -> Yellow (tz) -> Red (ad) -> Blue (ka)",
                "Position moves to corners clockwise (0 -> 2 -> 8 -> 6)"
            ],
            "boards": [
                { "0": { "slots": { "0": { "id": "b1-c1", "color": "ya", "size": 3 } } } },
                { "2": { "slots": { "0": { "id": "b2-c1", "color": "tz", "size": 3 } } } },
                { "8": { "slots": { "0": { "id": "b3-c1", "color": "ad", "size": 3 } } } }
            ],
            "targetBoard": { "6": { "slots": { "0": { "id": "t-c1", "color": "ka", "size": 3 } } } }
        }
    ],
    "sessions": [
        {
            "sessionNumber": 1,
            "exercises": [
                {
                    "id": "SQ11-A",
                    "sequence": "SQ11-A",
                    "session": 1,
                    "step": 1,
                    "rules": ["Color changes: Green -> Red -> Blue -> Yellow", "Size remains 4", "Position rotates clockwise"],
                    "boards": [
                        { "1": { "slots": { "0": { "id": "b1-c1", "color": "ya", "size": 4 } } } },
                        { "2": { "slots": { "0": { "id": "b2-c1", "color": "ad", "size": 4 } } } },
                        { "3": { "slots": { "0": { "id": "b3-c1", "color": "ka", "size": 4 } } } }
                    ],
                    "targetBoard": { "4": { "slots": { "0": { "id": "t-c1", "color": "tz", "size": 4 } } } }
                },
                {
                    "id": "SQ12-L",
                    "sequence": "SQ12-L",
                    "session": 1,
                    "step": 2,
                    "rules": ["Number increases by 1", "Color remains Red", "Size remains 2", "Position moves +1 cell"],
                    "boards": [
                        { "1": { "slots": { "0": { "id": "b1-c1", "color": "ad", "size": 2 } } } },
                        { "2": { "slots": { "0": { "id": "b2-c1", "color": "ad", "size": 2 }, "1": { "id": "b2-c2", "color": "ad", "size": 2 } } } },
                        { "3": { "slots": { "0": { "id": "b3-c1", "color": "ad", "size": 2 }, "1": { "id": "b3-c2", "color": "ad", "size": 2 }, "2": { "id": "b3-c3", "color": "ad", "size": 2 } } } }
                    ],
                    "targetBoard": { "4": { "slots": { "0": { "id": "t-c1", "color": "ad", "size": 2 }, "1": { "id": "t-c2", "color": "ad", "size": 2 }, "2": { "id": "t-c3", "color": "ad", "size": 2 }, "3": { "id": "t-c4", "color": "ad", "size": 2 } } } }
                }
            ]
        },
        {
            "sessionNumber": 2,
            "exercises": [
                {
                    "id": "SQ13-L",
                    "sequence": "SQ13-L",
                    "session": 2,
                    "step": 1,
                    "page": 4,
                    "rules": [
                        "Number of sub-slots decreases by 1 (4 -> 3 -> 2 -> 1)",
                        "Color changes: Green (ya) -> Blue (ka) -> Red (ad) -> Yellow (tz)",
                        "Position remains constant at 8"
                    ],
                    "boards": [
                        { "8": { "slots": { "0": { "id": "b1-c1-s1", "color": "ya", "size": 4 }, "1": { "id": "b1-c1-s2", "color": "ya", "size": 4 }, "2": { "id": "b1-c1-s3", "color": "ya", "size": 4 }, "3": { "id": "b1-c1-s4", "color": "ya", "size": 4 } } } },
                        { "8": { "slots": { "0": { "id": "b2-c1-s1", "color": "ka", "size": 3 }, "1": { "id": "b2-c1-s2", "color": "ka", "size": 3 }, "2": { "id": "b2-c1-s3", "color": "ka", "size": 3 } } } },
                        { "8": { "slots": { "0": { "id": "b3-c1-s1", "color": "ad", "size": 2 }, "1": { "id": "b3-c1-s2", "color": "ad", "size": 2 } } } }
                    ],
                    "targetBoard": { "8": { "slots": { "0": { "id": "t-c1-s1", "color": "tz", "size": 1 } } } }
                },
                {
                    "id": "SQ14-L",
                    "sequence": "SQ14-L",
                    "session": 2,
                    "step": 2,
                    "page": 5,
                    "rules": [
                        "Number increases by 1 (1 -> 2 -> 3 -> 4)",
                        "Color changes: Red (ad) -> Green (ya) -> Yellow (tz) -> Blue (ka)",
                        "Position moves clockwise (4 -> 1 -> 2 -> 5)"
                    ],
                    "boards": [
                        { "4": { "slots": { "0": { "id": "b1-c1", "color": "ad", "size": 1 } } } },
                        { "1": { "slots": { "0": { "id": "b2-c1", "color": "ya", "size": 2 }, "1": { "id": "b2-c2", "color": "ya", "size": 2 } } } },
                        { "2": { "slots": { "0": { "id": "b3-c1", "color": "tz", "size": 3 }, "1": { "id": "b3-c2", "color": "tz", "size": 3 }, "2": { "id": "b3-c3", "color": "tz", "size": 3 } } } }
                    ],
                    "targetBoard": { "5": { "slots": { "0": { "id": "t-c1", "color": "ka", "size": 4 }, "1": { "id": "t-c2", "color": "ka", "size": 4 }, "2": { "id": "t-c3", "color": "ka", "size": 4 }, "3": { "id": "t-c4", "color": "ka", "size": 4 } } } }
                }
            ]
        }
    ]
};
