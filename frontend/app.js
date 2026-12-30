const icons = {Keys:"🔑", Gadgets:"🎧", Bags:"🎒", Cards:"🪪", Other:"📦"};
const $ = s => document.querySelector(s);
let category = "";

// 1. Page transitions
function go(page) {
  const old = $(".scene.active");
  old.classList.add("seen");
  old.classList.remove("active");
  $("#" + page).classList.add("active");
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.go === page));
}
document.querySelectorAll("[data-go]").forEach(b => b.onclick = () => go(b.dataset.go));

// 2. One locker per category
for (const [name, icon] of Object.entries(icons)) {
  const locker = document.createElement("button");
  locker.className = "locker";
  locker.dataset.name = name;
  locker.innerHTML = `<div class="inside">${icon}</div><div class="door"><i></i>${icon}<small>${name}</small></div>`;
  locker.onclick = () => { category = category === name ? "" : name; $("#search").value = ""; render(); };
  $("#lockers").append(locker);
  $("select").add(new Option(name));
}

// 3. Show matching items
async function render() {
  const q = $("#search").value.trim().toLowerCase();
  const list = (await getItems()).filter(i =>
    (!category || i.category === category) &&
    `${i.name} ${i.category} ${i.place}`.toLowerCase().includes(q));

  document.querySelectorAll("#lockers .locker").forEach(l =>
    l.classList.toggle("open", l.dataset.name === category || (q !== "" && list.some(i => i.category === l.dataset.name))));

  const shelf = $("#items");
  shelf.replaceChildren();
  if (!list.length) shelf.textContent = "Nothing here yet. Try another word or report it.";

  list.forEach((item, n) => {
    const card = document.createElement("div");
    card.className = "card";
    card.style.animationDelay = n * 0.08 + "s";
    card.innerHTML = `<div class="pic"></div><b></b><p></p><p></p><button class="pill">Claimed</button>`;
    const pic = card.querySelector(".pic");
    if (item.photo) { const img = new Image(); img.src = item.photo; img.alt = item.name; pic.append(img); }
    else pic.textContent = icons[item.category];
    // textContent keeps typed text from running as HTML
    card.querySelector("b").textContent = item.name;
    const [place, contact] = card.querySelectorAll("p");
    place.textContent = "Found at " + item.place;
    contact.textContent = "Ask: " + item.contact;
    card.querySelector("button").onclick = async () => {
      if (card.dataset.sure) { await claimItem(item.id); toast("Marked as claimed"); render(); }
      else { card.dataset.sure = 1; card.querySelector("button").textContent = "Tap again to confirm"; }
    };
    shelf.append(card);
  });
}
$("#search").oninput = () => { category = ""; render(); };

// 4. Home: locker door opens, then we move to the locker room
function openHero(q) {
  $("#heroLocker").classList.add("open");
  setTimeout(() => {
    category = "";
    $("#search").value = q;
    render();
    go("find");
    $("#heroLocker").classList.remove("open");
  }, 800);
}
$("#heroForm").onsubmit = e => { e.preventDefault(); openHero($("#heroSearch").value); };
$("#heroLocker").onclick = () => openHero("");

// 5. Shrink the photo so it fits in browser storage
async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  const scale = Math.min(1, 300 / Math.max(bmp.width, bmp.height));
  c.width = bmp.width * scale;
  c.height = bmp.height * scale;
  c.getContext("2d").drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", 0.7);
}

$("#reportForm").onsubmit = async e => {
  e.preventDefault();
  const form = e.target;
  const data = Object.fromEntries(new FormData(form));
  try {
    data.photo = data.photo.size ? await shrink(data.photo) : "";
    await addItem(data);
  } catch {
    return toast("Could not save. Try a different photo.");
  }
  form.reset();
  category = data.category;
  $("#search").value = "";
  render();
  go("find");
  toast("Item saved in the locker");
};

function toast(msg) {
  $("#toast").textContent = msg;
  $("#toast").classList.add("show");
  setTimeout(() => $("#toast").classList.remove("show"), 2000);
}

$("nav button").classList.add("on");
render();
