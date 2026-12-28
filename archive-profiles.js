// Shared credit rules for the directory, artist records and individual drops.
window.DropDexProfiles = (() => {
  "use strict";
  const origin = "https://dropdexlabs.com/";
  const absolute = path => new URL(path, origin).href;
  const artistUrl = name => "artist.html?artist=" + encodeURIComponent(name);
  const dropUrl = drop => "drop.html?id=" + encodeURIComponent(drop.dropdex_id);
  const escape = value => String(value).replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");

  // Mirror the individual alias in sitemap.xml. Keep the original group URLs.
  const normalize = name => name.trim() === "Boogie T." ? "Boogie T" : name.trim();
  const members = credit => [...new Set(credit.split(",").map(normalize).filter(Boolean))];
  const artistLink = name => `<a href="${artistUrl(name)}">${escape(name)}</a>`;
  const memberLinks = credit => members(credit).map(artistLink).join(", ");
  const titles = {"Can_t Get Enough":"Can't Get Enough", "don_t stop":"don't stop",
    "Throwin_ Elbows":"Throwin' Elbows", "Bass Cannon (Flux_s Version)":"Bass Cannon (Flux's Version)"};
  const title = track => Object.hasOwn(titles, track) ? titles[track] : track;

  function index(data) {
    const profiles = new Map();
    for (const drop of data) {
      const credit = String(drop.artist ?? "").trim();
      const names = members(credit);
      if (names.length > 1) names.push(credit);
      for (const name of names) {
        const key = name.toLowerCase();
        if (!profiles.has(key)) profiles.set(key, {name, group: name.includes(","), drops: []});
        profiles.get(key).drops.push(drop);
      }
    }
    return profiles;
  }

  const ref = id => ({"@id": id});
  function act(name) {
    const url = absolute(artistUrl(name));
    return {"@type": "MusicGroup", "@id": url + "#artist", name, url};
  }

  function publish(path, crumbs, page, entities) {
    const url = absolute(path);
    const canonical = document.createElement("link");
    canonical.rel = "canonical";
    canonical.href = url;
    const site = {"@type": "WebSite", "@id": origin + "#website", name: "DropDex", url: origin};
    const trail = {"@type": "BreadcrumbList", "@id": url + "#breadcrumbs",
      itemListElement: [["Home", "/"], ["Archive", "archive.html"], ...crumbs].map(
        ([name, href], i) => ({"@type": "ListItem", position: i + 1, name, item: absolute(href)}))};
    const record = {"@id": url + "#page", url, name: document.title,
      description: document.querySelector('meta[name="description"]')?.content,
      isPartOf: ref(site["@id"]), breadcrumb: ref(trail["@id"]), ...page};
    const schema = document.createElement("script");
    schema.type = "application/ld+json";
    schema.textContent = JSON.stringify({"@context": "https://schema.org",
      "@graph": [site, trail, record, ...entities]}).replace(/</g, "\\u003c");
    document.head.append(canonical, schema);
  }

  function list(path, items) {
    return {"@type": "ItemList", "@id": absolute(path) + "#list", numberOfItems: items.length,
      itemListElement: items.map(([name, href], i) => ({
        "@type": "ListItem", position: i + 1, name, url: absolute(href)
      }))};
  }

  const directory = ["Artists", "artists.html"];
  function directorySchema(profiles) {
    const entries = list(directory[1], profiles.map(({name}) => [name, artistUrl(name)]));
    publish(directory[1], [directory], {"@type": "CollectionPage",
      mainEntity: ref(entries["@id"])}, [entries]);
  }

  function profileSchema({name, group}, drops) {
    const path = artistUrl(name);
    const artists = members(name).map(act);
    const entries = list(path, drops.map(d => [`${title(d.track)} — Drop ${d.drop_no}`, dropUrl(d)]));
    const page = group
      ? {"@type": "CollectionPage", about: artists.map(a => ref(a["@id"])), mainEntity: ref(entries["@id"])}
      : {"@type": "ProfilePage", mainEntity: ref(artists[0]["@id"]), mentions: ref(entries["@id"])};
    entries.about = artists.map(a => ref(a["@id"]));
    publish(path, [directory, [name, path]], page, [...artists, entries]);
  }

  function dropSchema(d, image) {
    const path = dropUrl(d);
    const url = absolute(path);
    const artists = members(d.artist).map(act);
    const recording = {"@type": "MusicRecording", "@id": url + "#recording",
      name: d.track, byArtist: artists.map(a => ref(a["@id"]))};
    if (/^\d{4}$/.test(String(d.release_year))) recording.datePublished = String(d.release_year);
    const clip = {"@type": "Clip", "@id": url + "#drop", identifier: d.dropdex_id,
      name: `${d.track} — Drop ${d.drop_no}`, isPartOf: ref(recording["@id"]), url};
    const time = /^(\d+):([0-5]\d)$/.exec(d.drop_time_display);
    if (time) clip.startOffset = Number(time[1]) * 60 + Number(time[2]);
    const card = {"@type": "VisualArtwork", "@id": url + "#card", artform: "Trading card",
      name: `${d.artist} — ${d.track} | DropDex ${d.dropdex_id}`,
      about: ref(clip["@id"]), image: absolute(image)};
    publish(path, [[clip.name, path]], {"@type": "WebPage",
      mainEntity: ref(clip["@id"]), about: ref(recording["@id"]), mentions: ref(card["@id"])},
      [...artists, recording, clip, card]);
  }

  return {index, normalize, members, memberLinks, artistUrl, dropUrl, escape, title,
    directorySchema, profileSchema, dropSchema};
})();
