export default {
  async fetch(request, env) {
    const corsHeaders = {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type",
    };

    if (request.method === "OPTIONS") {
      return new Response(null, { headers: corsHeaders });
    }

    const url = new URL(request.url);

    // ROUTE 1: Fetch Homepage Meta Feed
    if (request.method === "GET" && url.pathname === "/shows/meta") {
      const meta = await env.NEXTGEN_DB.get("shows_meta");
      return new Response(meta || "[]", {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // ROUTE 2: Fetch Target Show Payload
    if (request.method === "GET" && url.pathname.startsWith("/show/")) {
      const id = url.pathname.split("/")[2];
      const showData = await env.NEXTGEN_DB.get(`show_${id}`);
      
      if (!showData) {
        return new Response(JSON.stringify({ error: "Show data not found" }), { status: 404, headers: corsHeaders });
      }
      
      return new Response(showData, {
        headers: { ...corsHeaders, "Content-Type": "application/json" }
      });
    }

    // ROUTE 3: Save / Update Show Data Dynamically
    if (request.method === "POST" && url.pathname === "/update-show") {
      try {
        const data = await request.json();
        const showId = data.id;

        if (!showId) throw new Error("Unique Show ID/Slug is required");

        // 1. Store heavy payload directly (This ALREADY automatically stores all future fields!)
        await env.NEXTGEN_DB.put(`show_${showId}`, JSON.stringify(data));

        // 2. Future-Proof the Homepage Meta Feed
        const metaStr = await env.NEXTGEN_DB.get("shows_meta");
        let metaArr = metaStr ? JSON.parse(metaStr) : [];
        const metaIndex = metaArr.findIndex(s => s.id === showId);
        
        // ✨ THE MAGIC TRICK: Pull out the heavy fields, keep everything else dynamically!
        const { episodes, desc, ...dynamicFields } = data;

        const basicMeta = {
          ...dynamicFields, // Instantly includes ANY new fields you ever add to the dashboard!
          timestamp: data.timestamp || Date.now(),
          epCount: episodes ? Object.keys(episodes).length : 0
        };

        if (metaIndex > -1) {
          metaArr[metaIndex] = basicMeta; 
        } else {
          metaArr.push(basicMeta); 
        }

        await env.NEXTGEN_DB.put("shows_meta", JSON.stringify(metaArr));

        return new Response(JSON.stringify({ success: true, message: "Dynamic database entries synced successfully!" }), {
          headers: { ...corsHeaders, "Content-Type": "application/json" }
        });
      } catch (err) {
        return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: corsHeaders });
      }
    }

    // ROUTE 4: Fallback HTML Status Page
    const htmlFallback = `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>NextGen Dubz Fan-Dub API</title>
      <style>
        body { font-family: sans-serif; background-color: #050505; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; height: 100vh; margin: 0; }
        .container { background: rgba(20, 20, 22, 0.4); padding: 50px; border-radius: 20px; border: 1px solid rgba(255,255,255,0.08); text-align: center; box-shadow: 0 20px 40px rgba(0,0,0,0.6); backdrop-filter: blur(12px); }
        h1 { color: #8b5cf6; margin-top: 0; margin-bottom: 24px; font-weight: 800; }
        .status { display: inline-flex; align-items: center; gap: 10px; background: rgba(34, 197, 94, 0.1); color: #4ade80; padding: 12px 24px; border-radius: 30px; font-weight: bold; border: 1px solid rgba(34, 197, 94, 0.2); }
        .dot { width: 12px; height: 12px; background-color: #4ade80; border-radius: 50%; box-shadow: 0 0 10px #4ade80; animation: pulse 1.5s infinite; }
        @keyframes pulse { 0% { opacity: 1; transform: scale(1); } 50% { opacity: 0.5; transform: scale(0.8); } 100% { opacity: 1; transform: scale(1); } }
      </style>
    </head>
    <body>
      <div class="container">
        <h1>NextGen Dubz Fan-Dub API</h1>
        <div class="status"><div class="dot"></div> Status: Online</div>
      </div>
    </body>
    </html>
    `;

    return new Response(htmlFallback, {
      headers: { ...corsHeaders, "Content-Type": "text/html;charset=UTF-8" }
    });
  }
};
