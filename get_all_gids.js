import https from "https";

function getUrl(url) {
  https.get(url, (res) => {
    if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
      getUrl(res.headers.location);
      return;
    }
    
    let data = "";
    res.on("data", (chunk) => {
      data += chunk;
    });
    res.on("end", () => {
      console.log("HTML length:", data.length);
      
      // Look for sheet tab links or json configurations like "gid:" or goog.visualization
      // Google Sheets HTML typically has sheet tab headers inside "tt-sheet" or a JSON chunk with sheet data
      
      // Let's write regex to search for gid values
      const gidMatches = [...data.matchAll(/gid=(\d+)/g)].map(m => m[1]);
      const uniqueGids = [...new Set(gidMatches)];
      console.log("Found unique GID parameters:", uniqueGids);
      
      // Let's also look for sheet names in the HTML tab strip
      // e.g. class="goog-inline-block goog-tab" or class="sheet-tab"
      // or inside a javascript array of sheet names
      const parenthesizedMatches = [...data.matchAll(/href="[^"]*gid=(\d+)[^"]*"[^>]*>([^<]+)</g)];
      console.log("Found sheets in anchor tags:");
      parenthesizedMatches.forEach(m => {
        console.log(`- GID ${m[1]}: "${m[2].trim()}"`);
      });

      // Let's also search for any raw text that mentions "Arisan" or "Anggota"
      console.log("Does HTML mention 'anggota'?", data.toLowerCase().includes("anggota"));
      console.log("Does HTML mention 'arisan'?", data.toLowerCase().includes("arisan"));
      console.log("Does HTML mention 'kelompok'?", data.toLowerCase().includes("kelompok"));
      
      // Print first 2000 chars of data
      console.log("HTML Snippet:");
      console.log(data.substring(0, 1000));
    });
  }).on("error", (err) => {
    console.error("Error fetching sheet:", err.message);
  });
}

const url = "https://docs.google.com/spreadsheets/d/15-G69IdRi8lnUMTidmhwpKdS1P-ykYIw84euENKEsGU/htmlview";
getUrl(url);
