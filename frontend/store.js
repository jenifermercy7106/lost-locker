// All data lives here. Backend member: replace these 3 functions with fetch() calls.
const sample = [
  {id:1, name:"Bike keys", category:"Keys", place:"Parking", contact:"Security desk"},
  {id:2, name:"Room key with red tag", category:"Keys", place:"Library", contact:"Librarian"},
  {id:3, name:"Black earbuds", category:"Gadgets", place:"Canteen", contact:"Canteen counter"},
  {id:4, name:"Blue backpack", category:"Bags", place:"Block A", contact:"Office"},
  {id:5, name:"College ID card", category:"Cards", place:"Bus stop", contact:"Office"}
];

function save(items) { localStorage.setItem("items", JSON.stringify(items)); }

async function getItems() {
  return JSON.parse(localStorage.getItem("items")) || sample;
}
async function addItem(item) {
  save([{...item, id: Date.now()}, ...await getItems()]);
}
async function claimItem(id) {
  save((await getItems()).filter(i => i.id !== id));
}
