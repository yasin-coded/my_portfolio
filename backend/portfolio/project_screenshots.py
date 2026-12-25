"""Server-side helpers for additional project images (cover is separate on Project)."""

MAX_PROJECT_IMAGES_TOTAL = 5
MAX_ADDITIONAL_PROJECT_IMAGES = 4


def parse_id_list(value):
    if value is None or value == '':
        return []
    if isinstance(value, list):
        out = []
        for item in value:
            if item is None or str(item).strip() == '':
                continue
            out.append(int(item))
        return out
    parts = str(value).split(',')
    return [int(part.strip()) for part in parts if part.strip().isdigit()]


def _request_payload(request):
    if request is None:
        return {}
    from rest_framework.request import Request as DRFRequest
    from rest_framework.request import is_form_media_type

    if isinstance(request, DRFRequest):
        if is_form_media_type(request.content_type or ''):
            return request.data
        body = getattr(getattr(request, '_request', None), 'body', b'') or b''
        if body:
            import json

            try:
                parsed = json.loads(body.decode())
                if isinstance(parsed, dict):
                    return parsed
            except (ValueError, UnicodeDecodeError):
                pass
        return {}
    if hasattr(request, 'POST'):
        return request.POST
    return {}


def get_new_screenshot_files(request):
    if request is None:
        return []
    from rest_framework.request import Request as DRFRequest
    from rest_framework.request import is_form_media_type

    if isinstance(request, DRFRequest):
        content_type = request.content_type or ''
        if not is_form_media_type(content_type):
            return []
    elif not hasattr(request, 'FILES'):
        return []
    return list(request.FILES.getlist('screenshot_files'))


def screenshots_touch_request(request):
    if request is None:
        return False
    payload = _request_payload(request)
    if payload.get('remove_screenshot_ids') not in (None, ''):
        return True
    if payload.get('screenshot_order') not in (None, ''):
        return True
    return bool(get_new_screenshot_files(request))


def planned_additional_image_count(instance, request):
    new_files = get_new_screenshot_files(request)
    if instance is None:
        return len(new_files)

    if not screenshots_touch_request(request):
        return instance.screenshots.count()

    remove_ids = set(parse_id_list(_request_payload(request).get('remove_screenshot_ids', '')))
    kept = instance.screenshots.exclude(id__in=remove_ids).count()
    return kept + len(new_files)


def apply_screenshot_mutations(project, request, *, creating=False):
    from portfolio.models import ProjectImage
    from core.utils import validate_image_file

    if creating:
        new_files = get_new_screenshot_files(request)
        for index, file_obj in enumerate(new_files):
            validate_image_file(file_obj)
            ProjectImage.objects.create(
                project=project,
                image=file_obj,
                display_order=index,
            )
        return

    if not screenshots_touch_request(request):
        return

    remove_ids = parse_id_list(_request_payload(request).get('remove_screenshot_ids', ''))
    if remove_ids:
        project.screenshots.filter(id__in=remove_ids).delete()

    new_files = get_new_screenshot_files(request)
    for file_obj in new_files:
        validate_image_file(file_obj)
        ProjectImage.objects.create(project=project, image=file_obj, display_order=999)

    order_ids = parse_id_list(_request_payload(request).get('screenshot_order', ''))
    if order_ids:
        valid = set(project.screenshots.filter(id__in=order_ids).values_list('id', flat=True))
        position = 0
        for pk in order_ids:
            if pk not in valid:
                continue
            ProjectImage.objects.filter(pk=pk, project=project).update(display_order=position)
            position += 1
        for shot in project.screenshots.exclude(id__in=order_ids).order_by('display_order', 'id'):
            ProjectImage.objects.filter(pk=shot.pk).update(display_order=position)
            position += 1
    else:
        for index, shot in enumerate(project.screenshots.order_by('display_order', 'id')):
            if shot.display_order != index:
                ProjectImage.objects.filter(pk=shot.pk).update(display_order=index)


def validate_additional_image_count(count):
    from rest_framework import serializers

    if count > MAX_ADDITIONAL_PROJECT_IMAGES:
        raise serializers.ValidationError(
            {
                'screenshot_files': (
                    f'A project may have at most {MAX_ADDITIONAL_PROJECT_IMAGES} additional images '
                    f'({MAX_PROJECT_IMAGES_TOTAL} including cover).'
                )
            }
        )