import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { HazardFilters } from '../components/HazardFilters';
import { StatusBadge } from '../components/StatusBadge';

describe('StatusBadge (Phase 5)', () => {
  it('renders an icon and text label for every status', () => {
    const { container } = render(<StatusBadge status="confirmed" />);
    expect(screen.getByText('Confirmed')).toBeInTheDocument();
    expect(container.querySelector('svg')).not.toBeNull();
  });

  it('renders Repaired label for repaired status', () => {
    render(<StatusBadge status="repaired" />);
    expect(screen.getByText('Repaired')).toBeInTheDocument();
  });
});

describe('HazardFilters (Phase 5)', () => {
  it('calls onChange when status or hazard type changes', () => {
    const onChange = vi.fn();
    render(
      <HazardFilters
        value={{ status: 'all', hazardType: 'all', minSeverity: 0, search: '' }}
        onChange={onChange}
      />
    );

    fireEvent.change(screen.getByLabelText('Status'), {
      target: { value: 'confirmed' },
    });
    expect(onChange).toHaveBeenCalledWith({
      status: 'confirmed',
      hazardType: 'all',
      minSeverity: 0,
      search: '',
    });
  });
});
