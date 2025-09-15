const GIST_ID = process.env.GIST_ID;
const GITHUB_TOKEN = process.env.GITHUB_TOKEN;
const GIST_API = `https://api.github.com/gists/${GIST_ID}`;
const FILE_NAME = "paymentanimix.json";

// Fetch current file SHA
async function loadData() {
  const gistRes = await fetch(GIST_API, {
    headers: { Authorization: `token ${GITHUB_TOKEN}` },
  });
  if (!gistRes.ok) throw new Error(`Failed to fetch gist: ${gistRes.status}`);
  const gistJson = await gistRes.json();

  const file = gistJson.files[FILE_NAME];
  if (!file || !file.raw_url) throw new Error(`${FILE_NAME} not found`);

  const rawRes = await fetch(file.raw_url);
  if (!rawRes.ok) throw new Error(`Failed to fetch raw: ${rawRes.status}`);
  const json = await rawRes.json();

  return { data: json, sha: file.sha };
}

// Update gist with new price
async function saveData(newPrice, sha) {
  const payload = {
    description: "Update payment price",
    files: {
      [FILE_NAME]: {
        content: JSON.stringify({ price: newPrice }, null, 2),
        sha,
      },
    },
  };
  const res = await fetch(GIST_API, {
    method: "PATCH",
    headers: {
      Authorization: `token ${GITHUB_TOKEN}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error(`Failed to update gist: ${res.status}`);
}

export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") return res.status(200).end();

  if (req.method === "GET") {
    try {
      const { data } = await loadData();
      return res.status(200).json(data);
    } catch (err) {
      return res.status(500).json({ error: err.message });
    }
  }

  if (req.method === "POST") {
    try {
      const { price } = req.body;
      if (typeof price !== "number") {
        return res.status(400).json({ error: "Field 'price' must be a number" });
      }

      const { sha } = await loadData();
      await saveData(price, sha);

      return res.status(201).json({ message: "Price updated", price });
    } catch (err) {
      console.error(err);
      return res.status(500).json({ error: err.message });
    }
  }

  res.setHeader("Allow", "GET, POST, OPTIONS");
  return res.status(405).json({ error: "Method not supported" });
}
