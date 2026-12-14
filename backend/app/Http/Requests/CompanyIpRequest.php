<?php

namespace App\Http\Requests;

use Closure;
use Illuminate\Foundation\Http\FormRequest;

class CompanyIpRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    public function rules(): array
    {
        return [
            'label' => ['required', 'string', 'max:120'],
            'ip_address' => ['required', 'string', 'max:64', $this->cidrRule()],
            'office_id' => ['nullable', 'integer', 'exists:offices,id'],
            'department_id' => ['nullable', 'integer', 'exists:departments,id'],
            'is_active' => ['nullable', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];
    }

    private function cidrRule(): Closure
    {
        return function (string $attribute, mixed $value, Closure $fail) {
            $value = trim((string) $value);

            if (! str_contains($value, '/')) {
                if (filter_var($value, FILTER_VALIDATE_IP) === false) {
                    $fail('The IP address must be a valid IPv4/IPv6 address or CIDR range.');
                }

                return;
            }

            [$subnet, $prefix] = array_pad(explode('/', $value, 2), 2, null);

            if (filter_var($subnet, FILTER_VALIDATE_IP) === false || ! is_numeric($prefix)) {
                $fail('The IP address must be a valid IPv4/IPv6 address or CIDR range.');

                return;
            }

            $max = str_contains($subnet, ':') ? 128 : 32;

            if ((int) $prefix < 0 || (int) $prefix > $max) {
                $fail("The CIDR prefix must be between 0 and {$max}.");
            }
        };
    }
}
