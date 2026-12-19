import { defineCollection } from 'astro:content';
import { z } from 'astro/zod';
import { glob } from 'astro/loaders';

const blog = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/blog' }),
  schema: z.object({
    title: z.string(),
    pubDate: z.coerce.date(),
    draft: z.boolean().default(false),
    categories: z.array(z.enum(["Aventuras","Ayudas de juego","CDB Engine","CP 2020","Campañas","Cita","Clásicos del Mazmorreo","Creatividad","Crónicas","Crónicas de Ptolus","Cyberpunk Critical Red","D&D","D&D: Odyssey","El Desafío de los 30 días","En tiempos Oscuros","Eyes of the Lich Queen","Fichas de personaje","First Contact","Imagen","Juegos de rol","La Sombra del Rey Demonio","La cita del blog","Lost mine of Phandelver","Lugares misteriosos","Mechas","Minientrada","Naves","Noticias","OSR","Panasteri","Páginas Web","RQ6","Reflexiones","Relatos","Reseñas","Savage Appleseed","Savage Dragonstar","Savage First Contact","Savage Jernhest","Savage Nausicaä","Savage Sol Oscuro","Savage Star Drive","Savage The Witcher","Silent Möbius Salvaje","Sin clasificar","Sistema Sombra","Sistema d6","TBH Jernhest","The Black Hack","The Star Hack","Z-Corps"])).default([]),
    tags: z.array(z.enum(["13th Age","30 días","5e","Actualización","Akira","Appleseed","Armored Trooper VOTOMS","Arquetipos","Athas","BGC","Babylon 5","Bestiario","Bubblegum Crisis","CDM","CP2020","Cadaver exquisito","Campañas","Citas","Clase de Personaje","Creatividad","Crónicas","Cyberpunk","Cyberpunk 2020","Cyberpunk 2077","Cyberpunk RED","D&D","Dark Heresy","Dark Sun","Descargas","Dominion Tank Police","Dragonstar","Eberron","FCX","Fantasy AGE","First Contact","Frases","GITS","Ghost in the Shell","Haven: COV","Heavy Gear","Infected","Infinity","Interlock","Jernhest","Kola","Localizaciones","Lugares","Mapas","Mecha","Mediterráneo Mítico","Misterio","Mutants & Masterminds","Nausicaä","OSR","OotDL","Pathfinder","Patlabor","Phandelver","Pobladores de un Dios Muerto","Reinos Olvidados","Relato","Remolinos","Reseña","Rol","Rol Negro","RuneQuest","Savage Worlds","Serpent Skull","Silent Möbius","Silhouette","Sith","Sol Oscuro","Star Drive","Star Wars","Star Wars d6","TBH","The Black Hack","The Dark Eye","The Rad Hack","The Witcher","Trasfondo","Valken","Valkyria Chronicles","Variante","Vehiculos","WFRP","WH40k","Warhammer","Yukikaze","Z-Corps","Zombis","animé","aniversario","aventura","ayudas","cartas","d20","d6","educación","innovación","laboral","landmate","módulo","padres","psicología","reglas","sLAng"])).default([]),
    comments: z.array(z.object({
      author: z.string(),
      date: z.string(),
      content: z.string(),
    })).default([]),
  }),
});

export const collections = { blog };
