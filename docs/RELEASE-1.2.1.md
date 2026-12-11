# Plotmark 1.2.1

- Use one frame scheduler for camera motion, wildlife, and growth reveals. Pause Garden rendering while the tab is hidden or Journey is open.
- Continue zoom from the current camera position when a gesture reverses. Keep the camera orientation when visiting an earned region from above.
- Prepare the globe textures in a worker. Keep nearby terrain detail for the descent and reduce the cost of compositing two scenes during transitions.
- Retain failed browser traces in CI. The wildlife check measures rendered frames on a controlled clock and checks pause, resume, reload, tab visibility, Journey, and reduced motion.
