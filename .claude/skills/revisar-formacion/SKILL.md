---
name: revisar-formacion
description: Revisa la sección "Formación" de Notion y pregunta a Heri, una a una, qué novedades añadir al cerebro de la sección Skills de heriamezcua.com (src/data/skills.json). Úsala cuando diga "revisa Formación", "actualiza skills", "¿hay novedades para el cerebro?" o algo parecido.
---

# Revisar Formación → sección Skills

El cerebro de la sección Skills de la portada (`src/components/Skills.astro`, `#skills`) se dibuja con `src/data/skills.json`. Ese archivo es una copia
**aprobada a mano** de la página "Formación" de Notion. Regla principal: **nada nuevo entra
en la web sin que Heri diga que sí a esa entrada concreta.**

## Archivos

- `src/data/skills.json`: lo que se publica. Cada área, tema y nota guarda su ID de Notion en `notion`.
- `src/data/skills-ignored.json`: IDs que Heri rechazó. No se vuelven a preguntar.
  Guarda **solo IDs**, nunca títulos, porque el repositorio puede ser público.

## Cómo se lee Formación

La página raíz es `notion` en skills.json (Formación, `38455a557e7a801893a0e11ac392876a`).
Usa el conector de Notion (`notion-fetch` y `notion-query-data-sources` en modo `rows` con
`filter_properties: ["title"]`). Lee **solo títulos e IDs**, nunca el contenido de las páginas.

- Cada hijo de Formación es un **área**:
  - Si el hijo es una **página**, sus bases de datos y páginas hijas son los **temas**.
    Si no tiene hijos, el área tiene un solo tema con su mismo nombre e ID.
  - Si el hijo es una **base de datos**, el área tiene un solo tema con su mismo nombre e ID.
- Dentro de un tema que es **base de datos**, cada fila es una **nota**.
  Un tema que es **página** no tiene notas.
- **Books es distinta** (`43d55a557e7a81aab98ee5f8652d9c38`). Sus dos bases de datos no son temas:
  - Cada fila de **Library** es un libro, y cada libro es un **tema** (su `notion` es el ID de la fila).
  - Cada fila de **Reading Notes** es una **nota** del libro que indica su relación `Book`.
    Van en el orden de `Chapter`. De estas filas lee solo `Entry`, `Book` y `Chapter`.
- Ignora los bloques que no son páginas ni bases de datos.

Compara por ID, sin guiones y en minúsculas, nunca por título.

## Pasos

1. Lee `skills.json` y `skills-ignored.json` y recorre Formación en Notion.
2. Haz tres listas:
   - **Nuevas**: IDs que no están en ninguno de los dos archivos. Ignora también los hijos de un
     área o tema que esté en `skills-ignored.json`.
   - **Desaparecidas**: IDs de skills.json que ya no están en Notion.
   - **Renombradas**: mismo ID con otro título en Notion. No pasa nada si el título de la web
     es una versión acortada a propósito.
3. Si no hay nada nuevo ni desaparecido, dilo en una línea y termina.
4. **Pregunta por cada novedad** con AskUserQuestion. Se pueden poner hasta 4 preguntas en un
   diálogo, pero cada novedad lleva su propia pregunta. Opciones:
   - "Añadir": entra en la web.
   - "No añadir": su ID va a `skills-ignored.json`.
   - "Más tarde": no se toca nada y se volverá a preguntar la próxima vez.

   En cada pregunta indica dónde está: `Área › Tema › Nota`. Pregunta antes por las áreas y los
   temas nuevos que por sus notas. Si Heri rechaza un tema, no preguntes por sus notas.
   Si hay más de 12 novedades en un mismo tema, ofrece antes "añadir todas / elegir una a una".
5. Pregunta también por cada **desaparecida**: ¿quitarla de la web? Las **renombradas** se
   enumeran en un mensaje y se pregunta si se actualizan sus títulos.
6. Aplica solo lo aprobado:
   - Las notas nuevas van al final de su tema, como `{ "notion": "<id>", "title": "<título>" }`.
     Puedes acortar un título muy largo o quitar coletillas como "(Learn it!)", pero dilo.
   - Un tema nuevo necesita un `id` corto en kebab-case, único y estable, porque la página lo usa.
     No cambies nunca el `id` de algo que ya existe.
   - Un área nueva necesita `region` y `color`.
     - Región: la primera libre de `occipital`, `parietal`, `temporal-right`, `temporal-left`, `frontal`.
     - Color: uno que no esté en uso de `#B4236B`, `#4D7C0F`, `#0E7490`, `#A16207`.
     - Pregunta a Heri si le parecen bien la región y el color.
   - Si un tema nuevo está claramente relacionado con otro, propón añadir el enlace en `links`.
   - Pon `updated` con la fecha de hoy.
7. Ejecuta `npm run build` y comprueba que compila. Si el servidor de desarrollo está abierto,
   enseña la sección Skills de la portada (`/#skills`).
8. Resume qué se añadió, qué se rechazó y qué queda para más tarde.
9. **Publicar es de Heri.** Haz commit solo si lo pide, y antes de `git push` pregunta siempre.
   Al subir a `main`, la web se publica.
