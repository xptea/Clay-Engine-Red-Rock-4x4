uniform vec2 nudge;
uniform mat4 oldModel;
uniform mat4 nowView;
uniform mat4 oldView;
varying vec4 vNow;
varying vec4 vOld;
void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vNow = nowView * world;
    vOld = oldView * oldModel * vec4(position, 1.0);
    gl_Position = projectionMatrix * viewMatrix * world;
    gl_Position.xy += nudge * gl_Position.w;
}
