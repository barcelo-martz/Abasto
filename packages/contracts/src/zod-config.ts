import { z } from "zod";

// Zod 4 comprueba al crear cada esquema si puede compilar validadores con new Function. La CSP de los frontends
// prohíbe eval (RNF-10) y esa prueba dejaría un aviso en cada página: se valida sin compilar, que basta aquí.
// Va en su propio módulo, importado antes que los esquemas, porque los imports se evalúan antes que el resto.
z.config({ jitless: true });
