// The shop's own markup. app.js fills it in.
export const PAGE = `<nav class="cats" aria-label="Categories"><div id="cats"></div></nav><div id="catm" hidden></div>
<div id="finder">
<section class="top" id="values"><div class="in">
 <div><h1>Shop by what you care about</h1><p class="mu">Answer the questions and we fill in the map with where your values fit. You can also tap any piece yourself.</p><svg id="map" viewBox="-320 -262 640 524" role="group" aria-label="Values map"></svg><p id="say" class="sm" aria-live="polite"></p></div>
 <form class="q" id="quiz"></form>
</div></section>
<section class="in shop" id="shop">
 <button class="sec fb" id="fb" type="button" aria-expanded="false">Show filters</button>
 <aside class="side" id="side" aria-label="Filters"></aside>
 <div><div class="bar"><h2 id="cnt" aria-live="polite">Loading products</h2><label><span class="sm mu">Sort by</span><select id="sort"><option value="match">Best match for my values</option><option value="rate">Best reviewed</option><option value="lo">Price, low to high</option><option value="hi">Price, high to low</option></select></label></div>
 <div class="chips" id="chips"></div><div id="unk"></div><div class="grid" id="grid"></div><button class="sec" id="more" type="button">Show more</button></div>
</section>
</div>
<div id="product" hidden></div>
<div id="profile" hidden><div class="in doc"><a class="back" href="/products">Back to products</a><h1 tabindex="-1">My shopping profile</h1><p>Set rules that only apply where they matter to you. For example, no gluten in food, but not in makeup. They stay on every time you shop, and are saved in this browser only.</p><h2>My rules</h2><div id="rules"></div><form id="ruleform"><label class="f">It must be<select id="rg" required></select></label><label class="f">In<select id="rc" required></select></label><button class="pri" type="submit">Add rule</button></form><p class="mu sm">Rules go by what the brand or a label says. If you have an allergy, always check the package.</p></div></div>
<div class="lab" id="labels" hidden><div class="in"><a class="back" href="/products">Back to products</a><h1 tabindex="-1">Which labels are actually audited</h1><p class="mu" style="max-width:68ch">The green check means an independent auditor or lab did the checking, or a testing company that runs its own label. Labels with no count aren’t matched to a product here yet.</p><div class="tiers" id="tiers"></div><h3 style="margin-top:28px;font-size:20px">No mark, because the name alone doesn’t tell you</h3><div id="todo" style="max-width:90ch"></div></div></div>
<dialog id="dlg" aria-labelledby="dt"></dialog>
`
