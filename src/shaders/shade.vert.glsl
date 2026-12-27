// Casts a plant or a solid thing into a sun map.
uniform vec4 crown;
varying vec2 vPart;
void main() { vPart = fract(uv);
    vec4 world = modelMatrix * vec4(position, 1.0);
    if (crown.w > 0.0) world.xyz += wind(world.xz, clock, step(1.0, crown.x)) * bend(position, crown, length(modelMatrix[1].xyz));
    gl_Position = projectionMatrix * viewMatrix * world;
}
