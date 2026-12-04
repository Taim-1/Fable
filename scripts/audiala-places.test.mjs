import { describe, expect, it } from 'vitest';
import {
  AUDIALA_ALLOWED_PLACE_CATEGORIES,
  AUDIALA_ATTRIBUTION,
  AUDIALA_CSV_URL,
  AUDIALA_LICENSE,
  AUDIALA_MIN_SITELINKS,
  AUDIALA_SOURCE_COMMIT,
  makeAudialaLocalizedLabelsQuery,
  parseAudialaPlaceCandidates,
  parseCsvRows,
} from './audiala-places.mjs';

describe('Audiala place source', () => {
  it('pins the data source to a reviewed commit and records its attribution license', () => {
    expect(AUDIALA_SOURCE_COMMIT).toMatch(/^[0-9a-f]{40}$/u);
    expect(AUDIALA_CSV_URL).toContain(AUDIALA_SOURCE_COMMIT);
    expect(AUDIALA_LICENSE).toBe('CC BY 4.0');
    expect(AUDIALA_ATTRIBUTION).toBe('Data by Audiala — audiala.com');
  });

  it('parses quoted commas, escaped quotes and newlines safely', () => {
    expect(parseCsvRows('name,description\r\n"City, State","A ""quoted"" place\nwith a line break"\r\n'))
      .toEqual([
        ['name', 'description'],
        ['City, State', 'A "quoted" place\nwith a line break'],
      ]);
  });

  it('rejects malformed quoted CSV instead of silently truncating it', () => {
    expect(() => parseCsvRows('name,description\n"unfinished field')).toThrow(/quoted field/);
  });

  it('keeps only supported, popular place categories with four language columns present', () => {
    const csv = [
      'wikidata_id,name_en,name_fr,name_es,category,sitelinks,wikidata_pagerank',
      'Q1,Cairo,Le Caire,El Cairo,city,259,1349.7',
      'Q2,Eiffel Tower,Tour Eiffel,Torre Eiffel,tower,189,225.2',
      'Q3,Small local hall,Petite salle,Sala pequeña,building,20,0.1',
      'Q4,Unknown site,,,museum,300,4.2',
      'Q5,Generic landmark,Monument générique,Monumento genérico,unlisted-category,300,3',
      'not-a-qid,Wrong record,Wrong record,Wrong record,museum,500,5',
      'Q1,Cairo,Le Caire,El Cairo,city,100,5',
    ].join('\n');
    const candidates = parseAudialaPlaceCandidates(csv);
    expect(candidates).toEqual([
      expect.objectContaining({ qid: 'Q1', sitelinks: 259, category: 'city' }),
      expect.objectContaining({ qid: 'Q2', sitelinks: 189, category: 'tower' }),
    ]);
  });

  it('uses an explicitly supplied threshold and keeps place-type filtering strict', () => {
    const csv = [
      'wikidata_id,name_en,name_fr,name_es,category,sitelinks,wikidata_pagerank',
      'Q1,Cairo,Le Caire,El Cairo,city,259,1349.7',
      'Q2,Local museum,Musée local,Museo local,museum,49,1',
      'Q3,Castle,Château,Castillo,castle,60,3',
      'Q4,Ship,Navire,Barco,ship,90,4',
    ].join('\n');
    expect(parseAudialaPlaceCandidates(csv, 50).map(row => row.qid)).toEqual(['Q1', 'Q3']);
    expect(() => parseAudialaPlaceCandidates(csv, 0)).toThrow(RangeError);
  });

  it('queries canonical Wikidata labels for every supported language and stable item ID', () => {
    const query = makeAudialaLocalizedLabelsQuery(['Q1', 'Q2', 'Q1']);
    expect(query).toContain('VALUES ?item { wd:Q1 wd:Q2 }');
    expect(query).toContain('SELECT ?item ?language ?label');
    expect(query).toContain('FILTER(?language IN ("ar", "en", "fr", "es"))');
    expect(query).toContain('BIND(LANG(?label) AS ?language)');
    expect(query.split('\n')).toHaveLength(8);
    expect(query).not.toContain('\\n');
    expect(() => makeAudialaLocalizedLabelsQuery(['Q1; DROP'])).toThrow(TypeError);
  });

  it('rejects CSV files without the required multilingual fields', () => {
    expect(() => parseAudialaPlaceCandidates('wikidata_id,name_en\nQ1,Cairo')).toThrow(/missing columns/);
  });
});
