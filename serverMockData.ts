export const SERVER_MOCK_DATA = {
  "systemUsers": [
    {
      "id": "23456",
      "password": "password",
      "firstName": "Yonit",
      "lastName": "Levi",
      "role": "Researcher",
      "status": "Active"
    },
    {
      "id": "99999",
      "password": "admin",
      "firstName": "Admin",
      "lastName": "User",
      "role": "Admin",
      "status": "Active"
    }
  ],
  "participants": [
    {
      "id": "09876",
      "firstName": "testUser",
      "lastName": "1",
      "gender": 1,
      "group": 1,
      "school": "Begin Elementary",
      "city": "Tel Aviv",
      "avatarId": "01",
      "sessionCount": 2,
      "status": "Active",
      "createdAt": "15-03-2025",
      "updatedAt": "20-05-2025"
    },
    {
      "id": "12345",
      "firstName": "יוסי",
      "lastName": "כהן",
      "gender": 1,
      "group": 1,
      "school": "Begin Elementary",
      "city": "Tel Aviv",
      "avatarId": "01",
      "sessionCount": 2,
      "status": "Active",
      "createdAt": "15-03-2025",
      "updatedAt": "20-05-2025"
    },
    {
      "id": "23456",
      "firstName": "Dana",
      "lastName": "Levi",
      "gender": 2,
      "group": 2,
      "school": "Golda Meir",
      "city": "Haifa",
      "avatarId": "02",
      "sessionCount": 1,
      "status": "Inactive",
      "createdAt": "10-02-2025",
      "updatedAt": "18-05-2025"
    },
    {
      "id": "34567",
      "firstName": "Nir",
      "lastName": "Ron",
      "gender": 1,
      "group": 1,
      "school": "Yehuda HaNasi",
      "city": "Jerusalem",
      "avatarId": "04",
      "sessionCount": 0,
      "status": "Active",
      "createdAt": "25-04-2025",
      "updatedAt": "24-05-2025"
    },
    {
      "id": "45678",
      "firstName": "Noa",
      "lastName": "Shahar",
      "gender": 2,
      "group": 2,
      "school": "Makif D",
      "city": "Be'er Sheva",
      "avatarId": "05",
      "sessionCount": 5,
      "status": "Active",
      "createdAt": "05-01-2025",
      "updatedAt": "22-05-2025"
    },
    {
      "id": "56789",
      "firstName": "Tal",
      "lastName": "Friedman",
      "gender": 1,
      "group": 1,
      "school": "Tichon H",
      "city": "Netanya",
      "avatarId": "06",
      "sessionCount": 3,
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
    }
  ]
};
