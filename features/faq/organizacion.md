# De la primera compra al primer plato

Propuesta para ordenar las 70 preguntas de DNAture. El [índice de la guía](data/customer-guide.json) usa las [respuestas vigentes](data/faq.json). La guía interactiva usa este orden y la FAQ pública conserva sus categorías originales.

**¿Cuánto le doy?** Hoy hay que buscar entre *Alimentación natural*, *Pedidos y entregas*, *Precios y planes* y *Para gatos*. En la propuesta, **Porciones y horarios** reúne cuatro decisiones. Primero se estima el total del día, luego se reparte entre comidas, se revisa la frecuencia y se identifica cuándo conviene ajustar la cantidad. Quien ya conoce el total puede ir directo al reparto.

## Cómo entrar

| Si la persona piensa… | Puede ir directo a… |
| --- | --- |
| **Es mi primera compra** | Receta → porción diaria → presupuesto → pedido → almacenamiento → descongelación → cambio de alimento → cantidad por comida. |
| **Ya recibí el pedido** | Dónde guardarlo → cómo descongelar → cuánto dura → cuánto servir → si puede calentarlo. |
| **Tengo un gato** | Recetas para gatos, diferencias entre especies, cantidad, frecuencia, transición, rechazo del alimento nuevo, falta de apetito y suplementos. |
| **Algo salió mal** | Falta de apetito en gatos, molestias digestivas, cristales urinarios, alimento en mal estado, recongelación o problemas con el pedido. |

Los recorridos son opcionales. Cada paso lleva a una respuesta existente. Quien escribe una duda concreta también puede saltar al contenido de apoyo, por ejemplo «¿Hay descuentos por cantidad?».

## Índice completo

Hay siete temas con cuatro a ocho preguntas principales por tema. En **negrita** aparecen las 43 entradas. Al lado figuran las 26 consultas que amplían una respuesta. La pregunta restante repite exactamente la respuesta sobre cocinar. Conserva su enlace original.

### Elegir la comida

- **¿Con cuál receta empiezo?** Dieta completa y uso diario.
- **¿Cuál receta es para mi gato?** Diferencias entre perros y gatos.
- **¿Qué puede comer mi cachorro o gatito?** Edad y peso del perro para considerar una dieta cruda.
- **¿Y si mi mascota ya es mayor?**
- **¿Qué ingredientes trae cada receta?** Huesos y órganos.
- **¿Qué proteínas puedo elegir?** Elección de proteína dentro de una receta.
- **¿En qué se diferencia del concentrado?** Alimentación natural y BARF.

### Porciones y horarios

- **¿Cuánto le doy al día?** Cómo se calcula la ración.
- **¿Cuánto le sirvo en cada comida?**
- **¿Cuántas veces al día le doy de comer?**
- **¿Cuándo tengo que ajustar la porción?** Sobrepeso y esterilización.

### Comprar y pagar

- **¿Cuánto me va a costar la comida?** Diferencia de precio frente al concentrado y descuentos por cantidad.
- **¿En qué tamaños viene?**
- **¿Cómo hago mi pedido?** Con cuánta anticipación pedir.
- **¿Cómo pago?**
- **¿Puedo cambiar mi pedido?**
- **¿Puedo programar el próximo pedido?**

### Envío y retiro

- **¿Llegan a mi zona?** Coordinación de entregas a domicilio.
- **¿Cuánto cuesta el envío?**
- **¿Qué día me entregan?**
- **¿Puedo recogerlo o mandar a alguien?**
- **¿Y si no voy a estar en casa?**

### Guardar, descongelar y servir

- **Me llegó el pedido. ¿Dónde lo guardo?**
- **¿Cómo lo descongelo y cuánto tarda?**
- **¿Cuánto dura en la refri?** Duración en el congelador.
- **¿Puedo volver a congelarlo?**
- **¿Cómo sé si la comida se dañó?**
- **¿Puedo calentar la comida?**
- **¿Puedo cocinar esta receta?** Efecto sobre los nutrientes.

### Cambiar de alimento

- **¿Cómo paso del concentrado a DNAture?** Cambio de un día para otro.
- **¿Cómo hago el cambio con mi gato?**
- **¿Puedo combinarlo con concentrado?**
- **¿Cuánto tarda en acostumbrarse?**
- **Mi gato rechaza la comida nueva. ¿Qué hago?**
- **¿Puedo alternar proteínas?**

### Salud y asesoría

- **Mi gato dejó de comer. ¿Qué hago?**
- **¿Qué hago si tiene problemas digestivos?**
- **¿Cómo elijo si tiene alergias?** Alergias de piel en perros y cuidado del pelaje.
- **¿Y si mi perro tiene cristales en la orina?**
- **Mi perro come tierra. ¿Qué hago?**
- **¿Necesita suplementos?** Suplementos para gatos y espirulina.
- **¿Hay suplementos para las articulaciones?** Mejillón de labio verde.
- **¿Puedo pedir un plan personalizado?** Recetas a la medida y costo de la asesoría.

## Por qué este orden

Una secuencia de compra ayuda la primera vez, pero obliga a quien ya recibió el pedido a retroceder. Separar todo por especie duplicaría la compra, las entregas y buena parte del manejo del producto. La propuesta combina un índice por tarea con recorridos que reutilizan las mismas respuestas. Sigue el criterio de [GOV.UK sobre necesidades de las personas](https://www.gov.uk/service-manual/user-research/start-by-learning-user-needs) de partir de lo que quieren hacer y del lenguaje que usan.

Cada respuesta tiene un único lugar principal. Las conexiones entre preguntas permiten llegar desde otra duda razonable. Por ejemplo, al comparar proteínas también se puede consultar por alergias. Al calcular la ración se puede revisar el tamaño de los paquetes. El recorrido de gatos conserva las siete preguntas originales e incluye la orientación para estimar la cantidad según la especie.

### Qué encontramos al buscar

Probamos estas frases en el [buscador actual](lib/search.ts) y en el [índice propuesto](lib/customer-guide.ts). Son ejemplos editoriales elegidos para comprobar los destinos. Falta medir qué buscan los clientes y qué palabras usan espontáneamente.

| Frase | Resultados actuales | Destino directo propuesto |
| --- | ---: | --- |
| cuánto le doy | 0 | Porción diaria |
| porción | 21 | Porción diaria |
| cómo divido la porción | 0 | Cantidad por comida |
| cuántas veces al día | 0 | Frecuencia |
| pago | 8 | Métodos de pago |
| llegan a mi zona | 0 | Cobertura |
| cuánto dura en la refri | 1 | Conservación en refrigeración |
| mi gato no quiere comer la comida nueva | 0 | Rechazo durante la transición |
| mi gato dejó de comer | 0 | Advertencia sobre el ayuno en gatos |

El buscador actual incluye la descripción del tema en cada resultado. Por eso «pago» devuelve todo *Precios y planes*, con la respuesta específica al final. El índice propuesto reconoce frases seleccionadas, aun con variaciones de tildes, mayúsculas y puntuación. Las demás consultas quedan disponibles para búsqueda general.

## Qué falta antes de publicar

| Pregunta del cliente | Trabajo editorial |
| --- | --- |
| ¿Cuántos paquetes compro para una semana? | Conectar la ración con las presentaciones y la [estimación de paquetes](../feeding/README.md). Distinguir las opciones para perros de la orientación individual para gatos. |
| El paquete trae más de una comida. ¿Cómo lo divido? | Preparar un ejemplo por presentación que muestre cómo medir, separar y guardar el resto. Validar los pasos con el equipo de producto y la etiqueta de cada receta. |
| El pedido llegó descongelado o se fue la luz. ¿Qué hago? | Confirmar el procedimiento de atención y los datos que debe enviar el cliente. La pregunta sobre descongelación planificada cubre otra situación. |
| ¿Cuánto dura congelado? | Separar el dato que hoy está al final de la respuesta sobre comida descongelada. Mantener las diferencias entre productos congelados y deshidratados. |
| ¿Cuánto pago al final? | Conciliar el rango de envío y las condiciones de descuento de la FAQ con el [cobro en el carrito](../checkout/README.md) y las [reglas de compra](../../docs/commerce.md). Verificar también cuándo queda confirmado un pedido. |

## Cómo probarlo antes de diseñar

Comparar el índice actual y el propuesto solo con texto, mediante una [prueba de árbol](https://www.nngroup.com/articles/tree-testing/). Alternar el orden de las versiones entre clientes nuevos y recurrentes, con perros y con gatos. Presentar la situación sin mencionar el nombre del tema. Registrar primera elección, respuesta final y retrocesos.

| Situación | Destino esperado |
| --- | --- |
| «La calculadora me dio un total para todo el día. Le doy desayuno y cena. ¿Dónde averiguo cuánto poner en el plato?» | Cantidad por comida |
| «El paquete está en la refri desde ayer. ¿Dónde reviso hasta cuándo puedo usarlo?» | Duración en refrigeración |
| «El viernes voy a estar fuera cuando llegue el repartidor. ¿Dónde consulto si lo puede recibir mi vecina?» | Ausencia durante la entrega |
| «Mi gata sigue comiendo su alimento de siempre, pero deja el nuevo en el plato.» | Rechazo de la comida nueva |
| «Mi gata tampoco quiere su comida de siempre.» | Advertencia sobre el ayuno en gatos |

Si varias personas toman la misma ruta alternativa, revisar la etiqueta o agregar una conexión a la respuesta. Evaluar por separado la confusión entre las dos últimas situaciones para que el promedio general no la oculte.
