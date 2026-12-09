import { render } from '@testing-library/react';
import { DockedNavigationProvider, useDockedNavigationMode } from './docked-navigation';

const Probe = (): JSX.Element => <span>{useDockedNavigationMode()}</span>;

describe('docked navigation context', () => {
  it('defaults to reload outside a provider', () => {
    const { getByText } = render(<Probe />);
    expect(getByText('reload')).toBeTruthy();
  });

  it('provides the given mode to descendants', () => {
    const { getByText } = render(<DockedNavigationProvider mode='callback'><Probe /></DockedNavigationProvider>);
    expect(getByText('callback')).toBeTruthy();
  });
});
