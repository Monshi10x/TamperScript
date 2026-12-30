/**
 * A dropdown with a search box. Its list is only made when it's opened, and it only listens to the page while it's open: Capral has a dozen of these with hundreds of
 * choices each, and every click anywhere used to make every one's list again.
 */
class TDropdown {
      constructor({label, options, defaultValue = '', parent, onChange}) {
            this.options = [{label: '— None —', value: '', img: ''}, ...options];
            this.defaultValue = defaultValue;
            this.onChange = onChange;

            this.wrapper = document.createElement('div');
            this.wrapper.className = 'TDropdown-wrapper';

            this.display = document.createElement('div');
            this.display.className = 'TDropdown-display';
            this.display.tabIndex = 0;

            this.label = document.createElement('label');
            this.label.className = 'TDropdown-label';
            this.label.innerText = label;

            this.arrow = document.createElement('div');
            this.arrow.className = 'TDropdown-arrow';
            this.arrow.innerHTML = '&#9660;';

            this.resetBtn = document.createElement('div');
            this.resetBtn.className = 'TDropdown-reset';
            this.resetBtn.innerHTML = '&#8634;';

            this.list = document.createElement('div');
            this.list.className = 'TDropdown-list';
            this.list.style.display = 'none';

            this.searchInput = document.createElement('input');
            this.searchInput.className = 'TDropdown-search';
            this.searchInput.placeholder = 'Search...';
            this.list.appendChild(this.searchInput);

            this.itemContainer = document.createElement('div');
            this.list.appendChild(this.itemContainer);

            this.filteredOptions = this.options;

            this.searchInput.addEventListener('input', () => {
                  const term = this.searchInput.value.toLowerCase();
                  this.filteredOptions = this.options.filter(o =>
                        o.label.toLowerCase().includes(term)
                  );
                  this.renderOptions();
            });

            this.display.addEventListener('click', () => this.toggle());
            this.resetBtn.addEventListener('click', () => this.setValue(this.defaultValue));

            this.wrapper.appendChild(this.display);
            this.wrapper.appendChild(this.label);
            this.wrapper.appendChild(this.arrow);
            this.wrapper.appendChild(this.resetBtn);
            this.wrapper.appendChild(this.list);
            if(parent) parent.appendChild(this.wrapper);

            this.setValue(this.defaultValue);
      }

      /** Other choices, in the same dropdown. A value that's no longer one of them is cleared. onChange isn't called */
      setOptions(options) {
            this.options = [this.options[0], ...options];
            this.filteredOptions = this.options;
            const {onChange, selectedValue} = this;
            this.onChange = null;
            this.setValue(this.options.some(o => o.value === selectedValue) ? selectedValue : this.defaultValue);
            this.onChange = onChange;
            if(this.isOpen) this.renderOptions();
      }

      #closeOutside = e => {
            if(!this.wrapper.contains(e.target)) this.close();
      };

      get isOpen() {return this.wrapper.classList.contains('open');}

      renderOptions() {
            this.itemContainer.innerHTML = '';
            this.filteredOptions.forEach(opt => {
                  const item = document.createElement('div');
                  item.className = 'TDropdown-item';
                  item.dataset.value = opt.value;

                  if(opt.img) {
                        const img = document.createElement('img');
                        img.src = opt.img;
                        item.appendChild(img);
                  }
                  if(opt.icon) item.insertAdjacentHTML('beforeend', opt.icon); //an svg

                  const text = document.createElement('span');
                  text.innerText = opt.label;
                  item.appendChild(text);

                  item.addEventListener('click', () => {
                        this.setValue(opt.value);
                        this.close();
                  });

                  this.itemContainer.appendChild(item);
            });
      }

      toggle() {
            this.isOpen ? this.close() : this.open();
      }

      open() {
            this.renderOptions();
            document.addEventListener('click', this.#closeOutside);
            this.list.style.display = 'block';
            this.wrapper.classList.add('open');
            this.searchInput.focus();
      }

      close() {
            if(!this.isOpen) return;
            document.removeEventListener('click', this.#closeOutside);
            this.list.style.display = 'none';
            this.wrapper.classList.remove('open');
            this.searchInput.value = '';
            this.filteredOptions = this.options;
            this.itemContainer.replaceChildren();
      }

      setValue(val) {
            const option = this.options.find(o => o.value === val);
            if(!option) return;

            this.display.innerHTML = '';

            if(option.img) {
                  const img = document.createElement('img');
                  img.src = option.img;
                  img.style.width = '20px';
                  img.style.height = '20px';
                  img.style.objectFit = 'contain';
                  this.display.appendChild(img);
            }

            const text = document.createElement('span');
            text.innerText = option.label;
            text.className = "TDropdown-text";
            this.display.appendChild(text);
            text.classList.toggle('noneSelected', val === '');

            this.display.appendChild(this.arrow);
            this.display.appendChild(this.resetBtn);

            this.selectedValue = val;
            this.wrapper.classList.toggle('dropdownSelected', val !== '');


            this.resetBtn.style.display = val !== this.defaultValue ? 'block' : 'none';

            if(this.onChange) this.onChange(val);
      }

      getValue() {
            return this.selectedValue;
      }

      get element() {
            return this.wrapper;
      }
}
