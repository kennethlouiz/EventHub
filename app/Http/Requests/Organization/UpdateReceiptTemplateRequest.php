<?php

namespace App\Http\Requests\Organization;

use App\Models\Event;
use App\Models\Organization;
use App\Services\ReceiptService;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class UpdateReceiptTemplateRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $organization = $this->user('organization');
        $event = $this->route('event');

        return $organization instanceof Organization && $event instanceof Event
            && Gate::forUser($organization)->allows('update', $event);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $custom = $this->input('mode') === 'custom';
        /** @var Event $event */
        $event = $this->route('event');
        $rules = [
            'mode' => ['required', Rule::in(['default', 'custom', 'goods'])],
            'image' => ['bail', Rule::requiredIf($custom && empty($event->receipt_template['image_path'])), 'nullable', 'image', 'mimes:png,jpg,jpeg', 'extensions:png,jpg,jpeg', 'max:5120', 'dimensions:max_width=6000,max_height=6000'],
        ];
        if (! $custom) {
            return $rules;
        }
        $required = 'required';
        $rules['fields'] = [$required, 'array:'.implode(',', array_keys(ReceiptService::defaultFields()))];
        foreach (array_keys(ReceiptService::defaultFields()) as $field) {
            $rules['fields.'.$field] = [$required, 'array:x,y,width,font_size,color,align,enabled'];
            $rules["fields.{$field}.enabled"] = ['sometimes', 'boolean'];
            foreach (['x', 'y'] as $coordinate) {
                $rules["fields.{$field}.{$coordinate}"] = [$required, 'numeric', 'between:0,99'];
            }
            $rules["fields.{$field}.width"] = [$required, 'numeric', 'between:1,100'];
            $rules["fields.{$field}.font_size"] = [$required, 'integer', 'between:8,40'];
            $rules["fields.{$field}.color"] = [$required, 'string', 'regex:/^#[a-fA-F0-9]{6}$/'];
            $rules["fields.{$field}.align"] = [$required, Rule::in(['left', 'center', 'right'])];
        }

        return $rules;
    }

    /** @return array<\Closure> */
    public function after(): array
    {
        return [function (Validator $validator): void {
            if ($this->input('mode') !== 'custom') {
                return;
            }

            foreach (array_keys(ReceiptService::defaultFields()) as $field) {
                $x = $this->input("fields.{$field}.x");
                $width = $this->input("fields.{$field}.width");
                if (is_numeric($x) && is_numeric($width) && (float) $x + (float) $width > 100) {
                    $validator->errors()->add("fields.{$field}.width", 'The field must fit within the template width.');
                }
            }
        }];
    }
}
