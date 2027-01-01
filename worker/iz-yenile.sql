-- Bir kerelik: eski kayıtların izini yeni tanıma çevirir (renk, oturma ve el sırası fark etmez)
UPDATE mac SET iz = (SELECT CASE WHEN x < y THEN x || '|' || y ELSE y || '|' || x END FROM (SELECT
    (SELECT group_concat(value, ',') FROM (SELECT value FROM json_each(mac.b) ORDER BY value)) x,
    (SELECT group_concat(value, ',') FROM (SELECT value FROM json_each(mac.r) ORDER BY value)) y))
  || '|' || (SELECT group_concat(e, ',') FROM (SELECT
    (CASE json_extract(value,'$.player') WHEN 'Cevat' THEN 0 WHEN 'Çetin' THEN 1 WHEN 'Haydar' THEN 2 WHEN 'Oğuz' THEN 3 WHEN 'Ömer' THEN 4 WHEN 'Sinan' THEN 5 WHEN 'Şevki' THEN 6 ELSE 7 END)
    || '.' || json_extract(value,'$.pts') e FROM json_each(mac.eller) ORDER BY e));
