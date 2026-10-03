import { type Camera, type Raycaster, Vector2 } from "three";

export const aimRay = (
	raycaster: Raycaster,
	event: PointerEvent,
	canvas: HTMLCanvasElement,
	camera: Camera,
) => {
	const bounds = canvas.getBoundingClientRect();
	const pointer = new Vector2(
		((event.clientX - bounds.left) / bounds.width) * 2 - 1,
		-((event.clientY - bounds.top) / bounds.height) * 2 + 1,
	);
	raycaster.setFromCamera(pointer, camera);
};
