import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { Badge, Button, EmptyState, StatCard, Tabs } from '../components/ui';

describe('CAMPUS360 Design System UI Components', () => {
  it('renders Button and handles clicks', () => {
    const onClick = vi.fn();
    render(<Button onClick={onClick}>Submit Ticket</Button>);
    fireEvent.click(screen.getByRole('button', { name: 'Submit Ticket' }));
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('renders Badge, StatCard, EmptyState, and Tabs correctly', () => {
    const onTab = vi.fn();
    render(
      <div>
        <Badge tone="gold">Verified</Badge>
        <StatCard label="Enrolled Courses" value={4} icon={<span>i</span>} />
        <EmptyState title="No items" description="Nothing here yet." />
        <Tabs
          active="a"
          onChange={onTab}
          tabs={[
            { id: 'a', label: 'Alpha', count: 2 },
            { id: 'b', label: 'Beta' },
          ]}
        />
      </div>
    );
    expect(screen.getByText('Verified')).toBeInTheDocument();
    expect(screen.getByText('Enrolled Courses')).toBeInTheDocument();
    expect(screen.getByText('No items')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('tab', { name: /Beta/i }));
    expect(onTab).toHaveBeenCalledWith('b');
  });
});
