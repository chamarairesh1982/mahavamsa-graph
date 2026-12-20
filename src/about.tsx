import type { RefObject } from "react";
import audit from "../.generated/kg-audit.json";
import { colours, name, type Graph, type Lang, type NodeType } from "./graph";

const words = {
  en: {
    over: "THE EDITION",
    title: "About & sources",
    intro:
      "A Sinhala-first digital heritage project. This atlas lets you follow the claims, people and places in Sri Lanka’s chronicles without treating a story as proof that it happened.",
    standard: "Every connection needs a receipt",
    verified: "Verification gates passed",
    nodes: "Nodes",
    links: "Verified relationships",
    chapters: "Cited chronicle chapters",
    explicit: "Explicit",
    inferred: "Inferred",
    nav: "Source-navigation links are counted separately, not as historical assertions.",
    method: "Read the evidence marks",
    evidence1:
      "Explicit means a statement is directly found in the cited text. It does not mean that the event has independent historical confirmation.",
    evidence2:
      "Inferred means that an editorial bridge combines or interprets sources. The receipt explains its basis. The graph does not supply missing names, dates or verses.",
    evidence3:
      "Routes favour direct textual evidence: each step costs 1, an inferred step adds 1, and traversing against the recorded direction or through an event link adds 0.15 apiece. A shortest route shows connected statements, not biological descent.",
    types: "Ontology",
    nodeTypes: "Node types",
    edgeTypes: "Recorded directions",
    source: "Primary sources & credits",
    sources1:
      "The early Mahāvaṃsa is traditionally attributed to Mahānāma Thera. The principal reading here is the 1912 Pali Text Society edition by Wilhelm Geiger and Mabel Haynes Bode. Later Cūḷavaṃsa chapters are identified separately. Sinhala summaries are editorial, not quotations from a modern translation.",
    sources2:
      "The seed covers selected people and episodes through late Anuradhapura. Approximate reigns and editorial dynasty labels are marked; unestablished years remain unset.",
    contribute: "Contribute a new era",
    steps:
      "Fork the repository and submit a pull request with original Sinhala and English labels, an exact primary chapter and verse or section locator for every edge, and an explicit/inferred flag. Run npm run verify-kg and explain any conjecture in the evidence summary.",
    repo: "Contribute on GitHub",
    geiger: "Mahāvaṃsa: Geiger/Bode edition",
    cul: "Cūḷavaṃsa: Geiger/Rickmers",
    sinhalaEdition:
      "Further reading in Sinhala: Hikkaduwe Sri Sumangala Thera and Batuwantudawa (Library of Congress)",
    back: "Back to the graph",
  },
  si: {
    over: "මෙම සංස්කරණය",
    title: "තොරතුරු සහ මූලාශ්‍ර",
    intro:
      "සිංහලට මුල්තැන දෙන ඩිජිටල් උරුම ව්‍යාපෘතියකි. වංසකථාවල පුද්ගලයන්, ස්ථාන සහ සිදුවීම් අතර සබඳතා මූලාශ්‍ර සමඟ කියවිය හැකිය. කථාවක් තිබීම එහි සිදුවීම ස්වාධීනව තහවුරු නොකරයි.",
    standard: "සෑම සබඳතාවකටම මූලාශ්‍ර යොමුවක්",
    verified: "සත්‍යාපන පරීක්ෂණ සමත්",
    nodes: "අංග",
    links: "සත්‍යාපිත සබඳතා",
    chapters: "උපුටා දක්වන වංසකථා පරිච්ඡේද",
    explicit: "සෘජු සඳහන",
    inferred: "නිගමිත සබඳතාව",
    nav: "මූලාශ්‍ර වෙත යොමු පමණක් වන සබැඳි ඓතිහාසික ප්‍රකාශ ලෙස නොගණී.",
    method: "සාක්ෂි ලකුණු කියවන්න",
    evidence1:
      "සෘජු සඳහන යනු අදාළ මූලාශ්‍රයේම ප්‍රකාශයක් තිබීමයි. එය සිදුවීම ස්වාධීනව තහවුරු වීම නොවේ.",
    evidence2:
      "නිගමිත සබඳතාවක් යනු මූලාශ්‍ර අර්ථකථනය කර හෝ ඒවා එකට සලකා සංස්කාරකයන් පිහිටුවූ සබැඳියකි. නොදන්නා නම්, දින හෝ ගාථා මෙහි අනුමාන කර නොදමයි.",
    evidence3:
      "මාර්ගයක එක් පියවරකට 1 බැගින්ද, නිගමිත සබඳතාවකට අමතර 1ක්ද, සඳහන් දිශාවට විරුද්ධව යාමට හෝ සිදුවීම හරහා යාමට අමතර 0.15 බැගින්ද වැය වේ. මාර්ගයක් හමුවීම ඥාතිත්වය තහවුරු නොකරයි.",
    types: "දත්ත ව්‍යුහය",
    nodeTypes: "අංග වර්ග",
    edgeTypes: "සඳහන් සබඳතා දිශා",
    source: "මූලික මූලාශ්‍ර සහ ගෞරවය",
    sources1:
      "මුල් මහාවංසය සම්ප්‍රදාය අනුව මහානාම හිමියන්ට ආරෝපිතය. මෙහි මූලික කියවීම විල්හෙල්ම් ගයිගර් සහ මේබල් හේන්ස් බෝඩ්ගේ 1912 පාලි ටෙක්ස්ට් සොසයිටි සංස්කරණයයි. පසුකාලීන චූළවංස කොටස් වෙනම දක්වා ඇත. සිංහල විස්තර සංස්කාරක සාරාංශ මිස නව පරිවර්තනයකින් උපුටාගත් වචන නොවේ.",
    sources2:
      "දැනට ඇතුළත් වන්නේ අනුරාධපුර යුගය අග දක්වා තෝරාගත් පුද්ගලයන් හා සිදුවීම්ය. ආසන්න රාජ්‍ය කාල සහ සංස්කාරක වංශ වර්ගීකරණ වෙනම දක්වයි; නොදන්නා දින හිස්ව තබා ඇත.",
    contribute: "අලුත් යුගයක් එක් කරන්න",
    steps:
      "ගබඩාව පිටපත් කර සිංහල හා ඉංග්‍රීසි නම්, එක් එක් සබඳතාවට නිශ්චිත පරිච්ඡේදය හා ගාථාව හෝ කොටස, සහ සාක්ෂි වර්ගය ඇතුළත් Pull Request එකක් යොමු කරන්න. npm run verify-kg ක්‍රියාත්මක කර අනුමාන ඇත්නම් සාක්ෂි සාරාංශයේ පැහැදිලි කරන්න.",
    repo: "GitHub හරහා දායක වන්න",
    geiger: "මහාවංසය: ගයිගර් / බෝඩ් සංස්කරණය",
    cul: "චූළවංසය: ගයිගර් / රික්මර්ස් සංස්කරණය",
    sinhalaEdition:
      "වැඩිදුර සිංහල කියවීම: හික්කඩුවේ ශ්‍රී සුමංගල හිමි සහ බටුවන්තුඩාවේ පඬිතුමා (කොංග්‍රස් පුස්තකාලය)",
    back: "ජාලයට ආපසු යන්න",
  },
} as const;

export function About({
  graph,
  lang,
  show,
  heading,
  typeLabel,
}: {
  graph: Graph;
  lang: Lang;
  show: () => void;
  heading: RefObject<HTMLHeadingElement | null>;
  typeLabel: (t: NodeType) => string;
}) {
  const t = words[lang];
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const pct = (n: number) =>
    audit.relationships ? Math.round((n / audit.relationships) * 100) : 0;
  return (
    <main className="site-width about" id="about">
      <header className="about-hero">
        <p className="overline">{t.over}</p>
        <h1 ref={heading} tabIndex={-1}>
          {t.title}
        </h1>
        <p>{t.intro}</p>
        <button type="button" className="return-graph" onClick={show}>
          ← {t.back}
        </button>
      </header>
      <section className="about-section">
        <div className="about-label">
          <p className="overline">01</p>
          <h2>{t.standard}</h2>
        </div>
        <div>
          <p className="verification-badge">
            {audit.status === "passed" ? "✓ " + t.verified : audit.status}
          </p>
          <dl className="evidence-stats">
            {[
              [audit.nodes, t.nodes],
              [audit.relationships, t.links],
              [audit.chapters, t.chapters],
              [pct(audit.explicit) + "%", t.explicit],
              [pct(audit.inferred) + "%", t.inferred],
            ].map(([v, l]) => (
              <div key={l}>
                <dt>{l}</dt>
                <dd>{v}</dd>
              </div>
            ))}
          </dl>
          <p>{t.nav}</p>
          <h3>{t.method}</h3>
          <p>{t.evidence1}</p>
          <p>{t.evidence2}</p>
          <p>{t.evidence3}</p>
        </div>
      </section>
      <section className="about-section">
        <div className="about-label">
          <p className="overline">02</p>
          <h2>{t.types}</h2>
        </div>
        <div>
          <h3>{t.nodeTypes}</h3>
          <div className="about-types">
            {Object.keys(colours).map((k) => (
              <span key={k}>
                <i style={{ background: colours[k as NodeType] }} />
                {typeLabel(k as NodeType)}
              </span>
            ))}
          </div>
          <h3>{t.edgeTypes}</h3>
          <ul className="relation-examples">
            {audit.relations.map((r) => {
              const a = byId.get(r.source),
                b = byId.get(r.target);
              return (
                <li key={r.type}>
                  <strong>{lang === "si" ? r.si : r.en}</strong>
                  <small>
                    {a ? name(a, lang) : r.source} →{" "}
                    {b ? name(b, lang) : r.target}
                  </small>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
      <section className="about-section">
        <div className="about-label">
          <p className="overline">03</p>
          <h2>{t.source}</h2>
        </div>
        <div>
          <p>{t.sources1}</p>
          <p>{t.sources2}</p>
          <ul className="citations">
            <li>
              <a href="https://archive.org/details/mahavamsagreatch00geigrich">
                {t.geiger} ↗
              </a>
            </li>
            <li>
              <a href="https://books.lakdiva.org.lk/culavamsa/vol_2.html">
                {t.cul} ↗
              </a>
            </li>
            <li>
              <a href="https://guides.loc.gov/south-asian-collection/digital-collections">
                {t.sinhalaEdition} ↗
              </a>
            </li>
          </ul>
          <h3>{t.contribute}</h3>
          <p>{t.steps}</p>
          <a
            className="return-graph"
            href="https://github.com/chamarairesh1982/mahavamsa-graph"
          >
            {t.repo} ↗
          </a>
        </div>
      </section>
    </main>
  );
}
