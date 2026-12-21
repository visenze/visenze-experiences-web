import { buildBoxStyle } from './box-style';

describe('buildBoxStyle', () => {
  it('returns nothing for an unset config', () => {
    expect(buildBoxStyle(undefined, false)).toEqual({});
  });

  it('picks the light or dark colours', () => {
    const config = { backgroundColor: '#fff', backgroundColorDark: '#000', fontColor: '#111', fontColorDark: '#eee' };
    expect(buildBoxStyle(config, false)).toEqual({ backgroundColor: '#fff', color: '#111' });
    expect(buildBoxStyle(config, true)).toEqual({ backgroundColor: '#000', color: '#eee' });
  });

  it('builds a full border', () => {
    const border = { width: 2, color: '#aaa', colorDark: '#bbb', radius: 6 };
    expect(buildBoxStyle({ border }, false)).toEqual({ borderWidth: '2px', borderStyle: 'solid', borderColor: '#aaa', borderRadius: '6px' });
    expect(buildBoxStyle({ border }, true)).toMatchObject({ borderColor: '#bbb' });
  });

  it('copes with a partial border: width defaults to 1px and dark mode falls back to the light colour', () => {
    expect(buildBoxStyle({ border: { color: '#aaa' } }, false)).toEqual({ borderWidth: '1px', borderStyle: 'solid', borderColor: '#aaa' });
    expect(buildBoxStyle({ border: { color: '#aaa' } }, true)).toMatchObject({ borderWidth: '1px', borderColor: '#aaa' });
    expect(buildBoxStyle({ border: { width: 3 } }, true)).toEqual({ borderWidth: '3px', borderStyle: 'solid' });
  });
});
